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
 let rows=new Map(),afterAdd=null,afterCommit=null,quotaAt=0,adds=0;
 const micro=fn=>Promise.resolve().then(fn);
 const engine={close(){},transaction(name,mode){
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
  get:k=>rows.has(k)?copy(rows.get(k)):null,set:(k,v)=>rows.set(k,copy(v)),remove:k=>rows.delete(k),get adds(){return adds},
  afterAdd:f=>afterAdd=f,afterCommit:f=>afterCommit=f,quotaAt:n=>quotaAt=n};
}
async function run(options={}){
 const s=await source(options),host=db(),conn=await g.open({indexedDB:host.indexedDB});let epoch=true,time=now;
 const guard=()=>epoch,opts={...options,now:()=>time},m=conn.migrationReviews(s,build,guard,opts),preview=()=>m.preview(id);
 const legacy=await g.reviewLegacy(s,id,guard,options),original=copy(legacy.bundle);
 assert.throws(()=>conn.migrationReviews(s,"main",guard,opts),/build/);
 assert.deepEqual(await m.inspect(id),{status:"uninitialized",generation:null});
 const p=await preview();assert.equal(p.destination,"absent");assert.equal(p.receipt.phase,"reviewed-copy");
 assert.equal(p.receipt.owner,id);assert.equal(p.receipt.build,build);assert.equal(p.receipt.schema,1);
 assert.equal(p.receipt.sourceDigest,await (options.digest??r.hash)(JSON.stringify(original)));
 assert.equal(Object.isFrozen(p.source.records),true);assert.equal(host.get(id),null);assert.equal(host.get(key),null);
 await assert.rejects(()=>m.commit(copy(p),true),/approval/);await assert.rejects(()=>m.commit(p,false),/approval/);
 const separate=conn.migrationReviews(s,build,guard,opts);await assert.rejects(()=>separate.commit(p,true),/approval/);
 const changed=await preview();s.setItem(note,"B");await assert.rejects(()=>m.commit(changed,true),/source changed/);s.setItem(note,"A");
 s.setItem("torn-guide:workspace:v1:events:"+id,"{}");await assert.rejects(preview,/workspace/);s.removeItem("torn-guide:workspace:v1:events:"+id);
 s.setItem(a.journalKey(id),"pending");await assert.rejects(preview,/journal/);s.removeItem(a.journalKey(id));
 const expired=await preview();time=now+120000;await assert.rejects(()=>m.commit(expired,true),/expired/);time=now;
 const foreign=await preview();epoch=false;await assert.rejects(()=>m.commit(foreign,true),/epoch/);epoch=true;
 const quota=await preview();host.quotaAt(host.adds+2);await assert.rejects(()=>m.commit(quota,true),/Quota/);assert.equal(host.get(id),null);assert.equal(host.get(key),null);host.quotaAt(0);
 const interrupted=await preview();host.afterAdd(k=>{if(k===key)s.setItem(note,"B");});await assert.rejects(()=>m.commit(interrupted,true),/source changed/);
 assert.equal(host.get(id),null);assert.equal(host.get(key),null);s.setItem(note,"A");host.afterAdd(null);
 const good=await preview(),compete=await preview();
 assert.deepEqual(await m.commit(good,true),{status:"committed",generation:1,phase:"reviewed-copy",current:true});
 const record=host.get(id),receipt=host.get(key);
 assert.deepEqual(record,{version:1,playerId:id,generation:1,bundle:original});assert.deepEqual(receipt,good.receipt);
 assert.equal((await m.inspect(id)).status,"reviewed-copy");assert.deepEqual((await g.reviewLegacy(s,id,guard,options)).bundle,original);
 assert.deepEqual(await m.commit(compete,true),{status:"stale",generation:1,current:true});await assert.rejects(()=>m.commit(good,true),/approval/);
 await assert.rejects(preview,/already exists/);
 assert.equal((await conn.migrationReviews(s,"b".repeat(40),guard,opts).inspect(id)).status,"build-mismatch");
 host.set(id,{...record,generation:2});assert.equal((await m.inspect(id)).status,"destination-advanced");host.set(id,record);
 const different=await g.preparePreference(record,id,{section:"notes:gym",before:"A",after:"B"},options);
 host.set(id,{...different,generation:1});assert.equal((await m.inspect(id)).status,"copy-diverged");host.set(id,record);
 s.setItem(note,"B");assert.equal((await m.inspect(id)).status,"legacy-unresolved");
 const manifest=await r.observe(JSON.parse(original.manifestRaw),a.snapshot(s,id),id,options);
 s.setItem(r.key(id),JSON.stringify(manifest));assert.equal((await m.inspect(id)).status,"legacy-diverged");
 s.setItem(note,"A");s.setItem(r.key(id),original.manifestRaw);
 for(const patch of [{phase:"active"},{owner:"456"},{version:2},{schema:2},{generation:2},{sourceDigest:"invalid"},{build:"main"}]){
  host.set(key,{...receipt,...patch});await assert.rejects(()=>m.inspect(id),/Invalid migration receipt/);
 }
 host.set(key,{...receipt,sourceDigest:"f".repeat(64)});assert.equal((await m.inspect(id)).status,"legacy-diverged");host.set(key,receipt);
 host.remove(id);assert.equal((await m.inspect(id)).status,"missing-account");
 await assert.rejects(()=>conn.initialize(s,id,legacy,true,guard,options),/missing account/);assert.equal(host.get(id),null);
 await assert.rejects(preview,/already exists/);host.set(id,record);conn.close();
 // Adopt only exact matching generation-one copies, never advance or replace.
 const h2=db(),c2=await g.open({indexedDB:h2.indexedDB}),m2=c2.migrationReviews(s,build,guard,opts);
 h2.set(id,{...record,generation:2});await assert.rejects(()=>m2.preview(id),/differs/);
 h2.set(id,record);assert.equal((await m2.inspect(id)).status,"unreceipted-account");
 const adoption=await m2.preview(id);assert.equal(adoption.destination,"matching-copy");h2.afterCommit(()=>{epoch=false;});
 assert.deepEqual(await m2.commit(adoption,true),{status:"committed",generation:1,phase:"reviewed-copy",current:false});
 assert.equal(h2.adds,1);assert.deepEqual(h2.get(id),record);epoch=true;
 assert.equal((await m2.inspect(id)).status,"reviewed-copy");c2.close();
 console.log("PASS reviewed migration receipt: atomic copy, exact adoption, divergence, orphan hold, rollback and restart inspection.");
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
