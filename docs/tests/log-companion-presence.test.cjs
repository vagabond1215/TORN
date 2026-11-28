"use strict";
const assert=require("node:assert/strict"),r=require("../log-records.js"),c=require("../log-coverage.js"),a=require("../log-archive.js"),stage=require("../log-companion-staging.js");
const run=(function fixture(assert,r,c,a,stage){
 return async function run(){
  const owner="1",now=Date.UTC(2026,10,28),yes=()=>true,copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
  const packet={version:1,playerId:owner,capturedAt:now,rows:[{at:now,text:"Repeated"},{at:now,text:"Repeated"},{at:now,text:"Different"}]};
  const staged=(await stage.capture(stage.create(owner),owner,packet,true,yes,now)).state;
  const prepared=await stage.prepare(staged,owner,true,yes,now);
  const rows=await r.decodeCompanion(prepared.packet,owner,now),map=new Map(rows.map(row=>[JSON.stringify([owner,r.COMPANION,row.sourceId]),row]));
  const review={api:{playerId:owner,source:"api-log",version:1,generation:3,count:0,bytes:0,checkpoint:c.create(owner),blocked:null},companion:{playerId:owner,source:r.COMPANION,version:1,revision:2,count:rows.length,bytes:rows.reduce((n,v)=>n+2*JSON.stringify(v).length,0)}};
  let current=copy(review),reads=[],transactions=[],hook=null;
  // Controlled request harness, not an IndexedDB implementation. It executes
  // the real archive connection's callbacks and completion/abort boundaries.
  const db={close(){},transaction(names,mode){
   assert.deepEqual(names,["sync","records"]);assert.equal(mode,"readonly");
   transactions.push(mode);let pending=0,aborted=false;
   const tx={abort(){if(!aborted){aborted=true;queueMicrotask(()=>tx.onabort?.());}},
    objectStore(name){return {get(key){
     reads.push([name,copy(key)]);pending++;
     const req={};queueMicrotask(()=>{
      if(aborted)return;
      req.result=copy(name==="sync"?(key[1]==="api-log"?current.api:current.companion):map.get(JSON.stringify(key)));
      hook?.(name,key);req.onsuccess?.();pending--;
      if(!pending&&!aborted)queueMicrotask(()=>{if(!aborted)tx.oncomplete?.();});
     });return req;
    }}}
   };return tx;
  }};
  const indexedDB={open(){const req={result:db};queueMicrotask(()=>req.onsuccess());return req;}};
  const store=await a.open({indexedDB,IDBKeyRange:{}}),direct=(selected=rows,before=review,guard=yes,approved=true)=>a.verifyCompanionPresence(store,owner,before,selected,approved,guard);
  const p=await direct();assert.equal(p.status,"present");assert.equal(p.matched,3);assert.equal(p.releaseAllowed,false);
  assert.equal(transactions.length,1);assert.equal(reads.length,5);assert.deepEqual(reads.slice(2).map(v=>v[1]),rows.map(row=>[owner,r.COMPANION,row.sourceId]));
  const result=await stage.confirmAtomic(prepared.ticket,staged,store,owner,review,true,yes);
  assert.equal(result.marked,3);assert.equal(result.releaseAllowed,false);assert.deepEqual(result.state.entries.map(v=>v.row),staged.entries.map(v=>v.row));assert.ok(result.state.entries.every(v=>v.transferred));assert.ok(staged.entries.every(v=>!v.transferred));
  assert.deepEqual(current,review);
  await assert.rejects(async()=>a.verifyCompanionPresence({...store},owner,review,rows,true,yes),/Direct archive/);
  await assert.rejects(()=>stage.confirmAtomic(prepared.ticket,staged,{verifyCompanionPresence:async()=>p},owner,review,true,yes),/Direct archive/);
  await assert.rejects(async()=>direct([rows[0],rows[0]]),/identity/);
  await assert.rejects(async()=>direct([]),/bounded/);
  await assert.rejects(async()=>direct(Array(2001).fill(rows[0])),/bounded/);
  await assert.rejects(async()=>direct([{...rows[0],playerId:"2"}]),/identity/);
  await assert.rejects(async()=>direct(rows,review,yes,false),/Explicit/);
  const stale=copy(review);stale.api.generation++;
  assert.equal((await direct(rows,stale)).status,"stale");
  current.companion.revision++;assert.equal((await direct()).status,"stale");current=copy(review);
  const k=JSON.stringify([owner,r.COMPANION,rows[0].sourceId]);map.delete(k);
  assert.equal((await direct()).status,"missing");
  await assert.rejects(()=>stage.confirmAtomic(prepared.ticket,staged,store,owner,review,true,yes),/not durably present/);
  map.set(k,{...rows[0],text:"Conflict"});assert.equal((await direct()).status,"conflict");
  map.set(k,{...rows[0],sourceId:rows[1].sourceId});await assert.rejects(()=>direct(),/Invalid stored/);
  map.set(k,rows[0]);
  let alive=true;hook=name=>{if(name==="records")alive=false};await assert.rejects(()=>direct(rows,review,()=>alive),/authorization/);
  hook=null;
  const another=await stage.prepare(staged,owner,true,yes,now);
  hook=name=>{if(name==="records")stage.cancel(another.ticket)};
  await assert.rejects(()=>stage.confirmAtomic(another.ticket,staged,store,owner,review,true,yes),/authorization/);
  hook=null;
  await assert.rejects(()=>stage.confirmAtomic(prepared.ticket,{...staged,revision:staged.revision+1},store,owner,review,true,yes),/Stale/);
  hook=name=>{if(name==="records")store.abortPending()};await assert.rejects(()=>direct(),/aborted/);
  hook=null;assert.deepEqual(current,review);
  // The corruption fixture deletes/reinserts one map key; compare keyed
  // content rather than insertion order, which is not an archive property.
  assert.equal(map.size,rows.length);
  for(const row of rows)assert.deepEqual(map.get(JSON.stringify([owner,r.COMPANION,row.sourceId])),row);
  store.close();await assert.rejects(()=>direct(),/closed/);
  return "direct key reads, single readonly transaction, exact review, missing/conflict/foreign/stale/duplicate/oversize, guard/cancel/abort/close refusal, no writes or release";
 };
})(assert,r,c,a,stage);
module.exports=run;
if(require.main===module)run().then(console.log).catch(e=>{console.error(e);process.exitCode=1});
