"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n+".js"),"utf8");
const {a,r,l,g}=new Function(["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store"].map(read).join("\n")+"\nreturn {a:tornAccountStorage,r:tornAccountRevisions,l:tornCalendarLineage,g:tornAccountTransactionStore};")();
const id="123",build="a".repeat(40),key="migration:"+id,now=Date.now(),copy=x=>JSON.parse(JSON.stringify(x)),prefix="torn-city-guide:",cal=prefix+"activity-events:"+id,ledger=prefix+"activity-spend-ledger:"+id,note=prefix+"v1:profile:"+id+":notes:gym";
function storage(entries={}){const m=new Map(Object.entries(entries));return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};}
async function source(options){
 const s=storage({[cal]:"[]",[ledger]:"[]",[note]:"A"});
 const snap=a.snapshot(s,id),manifest=await r.observe(r.empty(id),snap,id,options);
 s.setItem(r.key(id),JSON.stringify(manifest));s.setItem(prefix+"calendar-lineage:v1:"+id,JSON.stringify(await l.initialize({...snap,manifest},id,options)));
 return s;
}
// Multi-request controlled transaction; no native serialization claim.
function db(){
 let rows=new Map(),afterAdd=null,afterCommit=null,quotaAt=0,adds=0,writes=0;
 const micro=fn=>Promise.resolve().then(fn);
 const engine={close(){},transaction(name,mode){
  if(mode==="readwrite")writes++;
  const staged=new Map([...rows].map(([k,v])=>[k,copy(v)]));
  let pending=0,aborted=false,wrote=false;
  const tx={objectStore:()=>({get:k=>req(staged.has(k)?copy(staged.get(k)):undefined),
   add(v){if(mode!=="readwrite"||staged.has(v.playerId))throw Error("ConstraintError");adds++;wrote=true;staged.set(v.playerId,copy(v));return req(undefined,true,v.playerId);},
   put(v){throw Error("Unexpected overwrite");}}),abort(){if(!aborted){aborted=true;micro(()=>tx.onabort?.());}}};
  function req(result,write=false,k=null){pending++;const q={result};micro(()=>{
   if(aborted)return;
   if(write&&quotaAt===adds){tx.error=Error("QuotaExceededError");tx.abort();return;}
   if(write)afterAdd?.(k);
   q.onsuccess?.();pending--;
   if(!aborted&&!pending)micro(()=>{if(!aborted&&!pending){if(wrote){rows=staged;afterCommit?.();}tx.oncomplete?.();}});
  });return q;}
  return tx;
 }};
 return {indexedDB:{open(){const q={result:engine};micro(()=>q.onsuccess?.());return q;}},
  get:k=>rows.has(k)?copy(rows.get(k)):null,set:(k,v)=>rows.set(k,copy(v)),remove:k=>rows.delete(k),get adds(){return adds},get writes(){return writes},
  afterAdd:f=>afterAdd=f,afterCommit:f=>afterCommit=f,quotaAt:n=>quotaAt=n,versionchange:()=>engine.onversionchange?.()};
}

async function run(options={}){
 const store=await source(options),host=db(),guardState={ok:true},guard=()=>guardState.ok;
 const origin="https://vagabond1215.github.io",runtime={playerId:id,build,origin,epoch:"e1",visible:true};
 const opts={...options,now:()=>now},cfg={indexedDB:host.indexedDB,store,readContext:()=>copy(runtime),guard,legacyOrigin:origin,build,now:()=>now};
 const open=()=>g.openAuthorityReview(cfg,opts),check=async (gate,status)=>{
  const v=await gate.inspect();assert.equal(v.status,status);assert.equal(v.mode,"hold");
  assert.equal(v.canReadOperational,false);assert.equal(v.canWrite,false);assert.equal(v.allowLegacyFallback,false);
  await assert.rejects(()=>gate.requireOperational(),/authority HOLD/);
 };
 const gate=await open();assert.deepEqual(Object.keys(gate).sort(),["inspect","invalidate","requireOperational"]);
 await check(gate,"uninitialized");assert.equal(host.writes,0);
 const ordinary=await g.open({indexedDB:host.indexedDB}),m=ordinary.migrationReviews(store,build,guard,opts);
 await m.commit(await m.preview(id),true);const record=host.get(id),receipt=host.get(key),writes=host.writes;
 await check(gate,"reviewed-copy");assert.equal((await gate.inspect()).isolation,"same-origin-unfenced");
 host.set(id,{...record,generation:2});await check(gate,"destination-advanced");host.set(id,record);
 host.remove(key);await check(gate,"unreceipted-account");host.set(key,receipt);
 host.remove(id);await check(gate,"missing-account");host.set(id,record);
 host.set(key,{...receipt,phase:"active"});await check(gate,"authority-unresolved");host.set(key,receipt);
 host.set(key,{...receipt,build:"b".repeat(40)});await check(gate,"build-mismatch");host.set(key,receipt);
 const different=await g.preparePreference(record,id,{section:"notes:gym",before:"A",after:"B"},opts);
 host.set(id,{...different,generation:1});await check(gate,"copy-diverged");host.set(id,record);
 store.setItem(note,"B");await check(gate,"legacy-unresolved");store.setItem(note,"A");
 const originalManifest=store.getItem(r.key(id));
 store.setItem(note,"B");store.setItem(r.key(id),JSON.stringify(await r.observe(JSON.parse(originalManifest),a.snapshot(store,id),id,opts)));
 await check(gate,"legacy-diverged");store.setItem(note,"A");store.setItem(r.key(id),originalManifest);
 for(const [k,v] of [["visible",false],["epoch","e2"],["playerId","456"],["build","b".repeat(40)],["origin","https://example.invalid"]]){
  const next=await open(),before=runtime[k];runtime[k]=v;await check(next,"authority-unresolved");
  runtime[k]=before;await check(next,"authority-unresolved");
 }
 const lost=await open();guardState.ok=false;await check(lost,"authority-unresolved");guardState.ok=true;await check(lost,"authority-unresolved");
 gate.invalidate();await check(gate,"authority-unresolved");
 assert.equal(host.writes,writes);assert.deepEqual(host.get(id),record);assert.deepEqual(host.get(key),receipt);
 const cross=await g.openAuthorityReview({...cfg,readContext:()=>({...runtime,origin:"https://example.invalid"})},opts);
 await check(cross,"cross-origin-transfer-unverified");assert.equal((await cross.inspect()).isolation,"separate-origin-unverified");
 host.versionchange();await check(cross,"authority-unresolved");await check(cross,"authority-unresolved");
 const empty=db(),ro=await g.open({indexedDB:empty.indexedDB,reviewOnly:true});
 const legacy=await g.reviewLegacy(store,id,guard,opts);
 await assert.rejects(()=>ro.initialize(store,id,legacy,true,guard,opts),/read-only/);
 const rm=ro.migrationReviews(store,build,guard,opts),p=await rm.preview(id);
 await assert.rejects(()=>rm.commit(p,true),/read-only/);assert.equal(empty.writes,0);assert.equal(empty.get(id),null);ro.close();
 let aborted=false,created=false;
 const unavailable={open(){const q={result:{createObjectStore(){created=true;}},transaction:{abort(){aborted=true;Promise.resolve().then(()=>{q.error=Error("AbortError");q.onerror?.();});}}};
 Promise.resolve().then(()=>q.onupgradeneeded?.({oldVersion:0}));return q;}};
 await assert.rejects(()=>g.openAuthorityReview({...cfg,indexedDB:unavailable},opts),/AbortError/);
 assert.equal(aborted,true);assert.equal(created,false);
 await assert.rejects(()=>g.openAuthorityReview({...cfg,indexedDB:null},opts),/unavailable/);
 ordinary.close();
 console.log("PASS fail-closed authority review, lifecycle/build/owner checks, no operational fallback, read-only transactions and no startup creation.");
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
