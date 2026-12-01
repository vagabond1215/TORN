"use strict";
const assert=require("node:assert/strict"),producer=require("../log-companion-producer-store.js");
async function run(){
  const id="1",at=Date.UTC(2026,10,30),yes=()=>true;
  const copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
  const packet=(text,playerId=id)=>({version:1,playerId,capturedAt:at,rows:[{at,text}]});
  const data=new Map();let failPut=false,hook=null,writes=0;
  // Controlled request callbacks, not an implementation of IndexedDB.
  // Commit writes only at completion; test native serialization separately.
  function mockDB(){
    return {close(){},transaction(name,mode){
      assert.equal(name,"producers");
      let aborted=false,count=0,proposed;
      const tx={abort(){if(!aborted){aborted=true;queueMicrotask(()=>tx.onabort?.());}},objectStore(){
        const request=(kind,value)=>{
          count++;const req={};
          queueMicrotask(()=>{
            if(aborted)return;
            if(kind==="get")req.result=copy(data.get(value));
            else {
              assert.equal(mode,"readwrite");
              if(failPut){tx.error=Error("QuotaExceededError");tx.abort();return;}
              proposed=copy(value);
            }
            hook?.(kind);if(aborted)return;
            req.onsuccess?.();count--;
            if(!count&&!aborted)queueMicrotask(()=>{
              if(aborted)return;
              if(proposed){data.set(proposed.playerId,proposed);writes++;}
              hook?.("complete");tx.oncomplete?.();
            });
          });return req;
        };
        return {get:key=>request("get",key),put:value=>request("put",value)};
      }};return tx;
    }};
  }
  const indexedDB={open(){const req={result:mockDB()};queueMicrotask(()=>req.onsuccess());return req;}};
  const a=await producer.open({indexedDB}),b=await producer.open({indexedDB});
  assert.equal(await a.review(id,yes),null);
  await assert.rejects(()=>a.start(id,null,false,yes),/Explicit/);
  const started=await a.start(id,null,true,yes);assert.equal(started.status,"committed");
  assert.equal((await b.start(id,null,true,yes)).status,"stale");
  let out=await a.capture(started.lease,started.record,packet("one"),at);
  assert.equal(out.status,"committed");assert.equal(out.record.stage.entries.length,1);
  const first=copy(out.record),n=writes;
  out=await a.capture(started.lease,first,packet("one"),at);
  assert.equal(out.status,"unchanged");assert.equal(writes,n);
  assert.deepEqual(out.record,first);
  await assert.rejects(()=>b.capture(started.lease,first,packet("forged"),at),/start required/);
  assert.equal(await b.review("2",yes),null);
  const foreign=await b.start("2",null,true,yes);
  await assert.rejects(()=>b.capture(foreign.lease,foreign.record,packet("foreign"),at),/foreign/);
  assert.deepEqual(await a.review(id,yes),first);
  // Exact-state reviewed restart fences old generations.
  const second=await b.start(id,first,true,yes);
  assert.equal(second.record.generation,first.generation+1);
  assert.deepEqual(second.record.stage,first.stage);
  assert.equal((await a.capture(started.lease,first,packet("late"),at)).status,"stale");
  await assert.rejects(()=>a.capture(started.lease,first,packet("retry"),at),/start required/);
  out=await b.capture(second.lease,second.record,packet("two"),at);
  assert.equal(out.record.stage.entries.length,2);
  const two=copy(out.record);
  // A new connection must explicitly start even with persisted running mode.
  const reopened=await producer.open({indexedDB});
  assert.deepEqual(await reopened.review(id,yes),two);
  await assert.rejects(()=>reopened.capture({},two,packet("no consent"),at),/start required/);
  failPut=true;
  await assert.rejects(()=>b.capture(second.lease,two,packet("quota"),at),/Quota/);
  failPut=false;assert.deepEqual(await b.review(id,yes),two);
  await assert.rejects(()=>b.capture(second.lease,two,packet("retry"),at),/start required/);
  let alive=true;const third=await reopened.start(id,two,true,()=>alive);
  hook=kind=>{if(kind==="put")alive=false;};
  await assert.rejects(()=>reopened.capture(third.lease,third.record,packet("epoch"),at),/authorization/);
  hook=null;assert.deepEqual(await a.review(id,yes),third.record);
  const fourth=await a.start(id,third.record,true,yes);
  hook=kind=>{if(kind==="put")a.abortPending();};
  await assert.rejects(()=>a.capture(fourth.lease,fourth.record,packet("abort"),at),/aborted/);
  hook=null;assert.deepEqual(await b.review(id,yes),fourth.record);
  alive=true;const fifth=await b.start(id,fourth.record,true,()=>alive);
  hook=kind=>{if(kind==="complete")alive=false;};
  out=await b.capture(fifth.lease,fifth.record,packet("committed but not current"),at);
  hook=null;assert.equal(out.status,"committed");assert.equal(out.current,false);
  assert.equal(out.record.stage.entries.length,3);
  assert.deepEqual(await a.review(id,yes),out.record);
  await assert.rejects(()=>b.capture(fifth.lease,out.record,packet("retry"),at),/start required/);
  const pause=await a.pause(id,out.record,true,yes);
  assert.equal(pause.record.mode,"paused");assert.deepEqual(pause.record.stage,out.record.stage);
  const restart=await reopened.start(id,pause.record,true,yes);
  assert.equal(restart.record.generation,pause.record.generation+1);
  const tampered=copy(restart.record);tampered.stage.entries[0].transferred=true;
  await assert.rejects(()=>reopened.capture(restart.lease,tampered,packet("mark"),at),/Untrusted/);
  assert.deepEqual(await a.review(id,yes),restart.record);
  a.close();b.close();reopened.close();
  await assert.rejects(()=>a.review(id,yes),/authorization/);
  return "producer review/start/CAS, retained records, stale generation, owner isolation, no restart or forged lease, quota and abort, committed-not-current, pause, no transfer marks";
}
module.exports=run;
if(require.main===module)run().then(console.log).catch(e=>{console.error(e);process.exitCode=1});
