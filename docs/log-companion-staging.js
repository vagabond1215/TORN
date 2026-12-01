"use strict";
/* Isolated candidate staging protocol; no live producer, DOM bridge, persistence or release. */
const tornCompanionLogStaging=(function staging(records,archive,preview){
  const tickets=new WeakMap(),MAX_ROWS=archive.MAX_RECORDS,MAX_BYTES=archive.MAX_BYTES;
  const exact=(v,keys)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  const copy=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const guardCheck=g=>{if(typeof g!=="function"||g()!==true)throw Error("Companion staging authorization changed");};
  const approved=v=>{if(v!==true)throw Error("Explicit companion staging review required");};
  const idCompare=(a,b)=>a.row.sourceId<b.row.sourceId?-1:a.row.sourceId>b.row.sourceId?1:0;
  function create(playerId){return {version:1,playerId:records.owner(playerId),revision:0,entries:[]};}
  function validate(state,owner){
    if(!exact(state,["version","playerId","revision","entries"])||state.version!==1||state.playerId!==owner||!Number.isSafeInteger(state.revision)||state.revision<0||!Array.isArray(state.entries)||state.entries.length>MAX_ROWS)throw Error("Invalid companion staging state");
    let bytes=0,prior=null;
    const groups=new Map();
    for(const e of state.entries){
      if(!exact(e,["row","transferred"])||typeof e.transferred!=="boolean"||!records.validCompanion(e.row,owner)||prior&&idCompare(prior,e)>=0)throw Error("Invalid staged companion row");
      prior=e;bytes+=2*JSON.stringify(e).length;
      if(bytes>MAX_BYTES)throw Error("Companion staging capacity exceeded");
      const hash=e.row.sourceId.split(":")[0],g=groups.get(hash);
      if(g&&(g.row.occurredAt!==e.row.occurredAt||g.row.text!==e.row.text)||e.row.occurrence!==(g?.row.occurrence??0)+1)throw Error("Invalid companion occurrence prefix");
      groups.set(hash,e);
    }
    return bytes;
  }
  function next(state,entries){
    if(state.revision===Number.MAX_SAFE_INTEGER)throw Error("Companion staging revision exhausted");
    return {...state,revision:state.revision+1,entries};
  }
  // Candidate only: caller must persist via an exact-state CAS before capture
  // is acknowledged. A full store never silently trims old or new observations.
  async function capture(state,playerId,packet,consent,guard,now=Date.now()){
    const owner=records.owner(playerId);approved(consent);guardCheck(guard);validate(state,owner);
    const before=copy(state),incoming=await records.decodeCompanion(packet,owner,now);
    guardCheck(guard);
    const entries=new Map(before.entries.map(e=>[e.row.sourceId,e]));let added=0;
    for(const row of incoming){
      const prior=entries.get(row.sourceId);
      if(prior){
        if(records.classifyCompanion(prior.row,row)!=="duplicate")throw Error("Staged companion identity conflict");
      }else{entries.set(row.sourceId,{row,transferred:false});added++;}
    }
    if(!added)return {status:"unchanged",before,state:copy(before),added:0};
    if(entries.size>MAX_ROWS)return {status:"limit",before,state:copy(before),added:0};
    const sorted=[...entries.values()].sort(idCompare);
    if(sorted.reduce((n,e)=>n+2*JSON.stringify(e).length,0)>MAX_BYTES)return {status:"limit",before,state:copy(before),added:0};
    const candidate=next(before,sorted);validate(candidate,owner);
    return {status:"staged",before,state:candidate,added};
  }
  // Legacy V1 import reconstructs ordinal identities from a complete group.
  // Never split a group across batches or omit its already transferred prefix.
  async function prepare(state,playerId,consent,guard,now=Date.now()){
    const owner=records.owner(playerId);approved(consent);guardCheck(guard);validate(state,owner);
    const before=copy(state),groups=new Map();
    for(const e of before.entries){
      const key=e.row.sourceId.split(":")[0];
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(e);
    }
    const selected=[];
    for(const group of groups.values()){
      if(group.every(e=>e.transferred))continue;
      if(selected.length+group.length>records.MAX_COMPANION_PACKET)break;
      selected.push(...group);
    }
    if(!selected.length)return {status:"empty"};
    const packet={version:1,playerId:owner,capturedAt:now,rows:selected.map(e=>({at:e.row.occurredAt,text:e.row.text}))};
    const decoded=await records.decodeCompanion(packet,owner,now);
    guardCheck(guard);
    const byId=new Map(decoded.map(r=>[r.sourceId,r]));
    if(decoded.length!==selected.length||selected.some(e=>!byId.has(e.row.sourceId)||records.classifyCompanion(e.row,byId.get(e.row.sourceId))!=="duplicate"))throw Error("Companion transfer identity changed");
    const ticket=Object.freeze({});
    tickets.set(ticket,{owner,before,selected,guard});
    return {status:"prepared",ticket,packet:copy(packet),count:selected.length,pending:selected.filter(e=>!e.transferred).length};
  }
  function cancel(ticket){tickets.delete(ticket);}
  // Trusted Guide-side direct read only; no DOM acknowledgment is accepted.
  // Marks a candidate, never removes staged records or writes either store.
  async function confirm(ticket,state,store,playerId,reviewed,consent,guard){
    const owner=records.owner(playerId);approved(consent);guardCheck(guard);validate(state,owner);
    const stage=tickets.get(ticket);
    if(!stage||stage.owner!==owner||!same(state,stage.before))throw Error("Stale or foreign companion transfer review");
    const active=()=>tickets.get(ticket)===stage&&stage.guard()===true&&guard()===true;
    guardCheck(active);
    const snapshot=await preview.prepareUnified(store,owner,reviewed,true,active);
    const durable=new Map(snapshot.chunks.filter(c=>c.source===records.COMPANION).flatMap(c=>c.records).map(r=>[r.sourceId,r]));
    for(const e of stage.selected){
      const row=durable.get(e.row.sourceId);
      if(!row||records.classifyCompanion(row,e.row)!=="duplicate")throw Error("Companion transfer is not durably present");
    }
    guardCheck(active);
    if(!same(await store.reviewSources(owner,active),snapshot.review))throw Error("Archive changed; review transfer again");
    guardCheck(active);
    return markedCandidate(stage,owner,snapshot.review);
  }
  function markedCandidate(stage,owner,review){
    const ids=new Set(stage.selected.map(e=>e.row.sourceId)),before=copy(stage.before);
    const candidate=next(before,before.entries.map(e=>ids.has(e.row.sourceId)?{row:e.row,transferred:true}:e));
    validate(candidate,owner);
    return {status:"verified-candidate",before,state:candidate,archiveReview:copy(review),marked:stage.selected.filter(e=>!e.transferred).length,releaseAllowed:false};
  }
  // Independent strict path. No injected paging facade, receipt or DOM event
  // can substitute for the actual archive connection. The result remains a
  // non-persistent candidate; the producer has not committed anything.
  async function confirmAtomic(ticket,state,store,playerId,reviewed,consent,guard){
    const owner=records.owner(playerId);approved(consent);guardCheck(guard);validate(state,owner);
    const stage=tickets.get(ticket);
    if(!stage||stage.owner!==owner||!same(state,stage.before))throw Error("Stale or foreign companion transfer review");
    const active=()=>tickets.get(ticket)===stage&&stage.guard()===true&&guard()===true;
    guardCheck(active);
    const result=await archive.verifyCompanionPresence(store,owner,reviewed,stage.selected.map(e=>e.row),true,active);
    guardCheck(active);
    if(result.status!=="present")throw Error(result.status==="stale"?"Archive changed; review transfer again":"Companion transfer is not durably present");
    if(result.matched!==stage.selected.length||result.releaseAllowed!==false)throw Error("Invalid companion presence result");
    return markedCandidate(stage,owner,result.review);
  }
  return Object.freeze({create,validate,capture,prepare,confirm,confirmAtomic,cancel,MAX_ROWS,MAX_BYTES});
})(
 typeof module!=="undefined"&&module.exports?require("./log-records.js"):tornLogRecords,
 typeof module!=="undefined"&&module.exports?require("./log-archive.js"):tornLogArchive,
 typeof module!=="undefined"&&module.exports?require("./log-export-preview.js"):tornLogExportPreview
);
if(typeof module!=="undefined"&&module.exports)module.exports=tornCompanionLogStaging;
