"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n+".js"),"utf8");
const {fixture}=require("./account-transaction-backup.test.cjs");
const names=["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store"];
// Native path uses the actual V4 codec. Adapted harness may supply a
// fixture-only authenticated-decoder stand-in at this test boundary.
function build(codecOverride){
 const source=names.map(read).join("\n")+"\n"+(codecOverride?"const tornAccountBackup=codecOverride;":read("account-backup"))+
  "\nreturn {g:tornAccountTransactionStore,b:tornAccountBackup,r:tornAccountRevisions};";
 return new Function("codecOverride",source)(codecOverride);
}
const id="123",pass="independent fixture recovery phrase",copy=v=>JSON.parse(JSON.stringify(v));
function legacy(){
 const m=new Map();
 return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),clear:()=>m.clear()};
}
// Controlled request callbacks, not native IDB or cross-tab serialization.
function db(initial=null){
 let current=copy(initial),receipt=null,quota=false,afterAdd=null,afterCommit=null,adds=0;
 const micro=f=>Promise.resolve().then(f);
 const engine={close(){},transaction(name,mode){
  let staged=copy(current),wrote=false,aborted=false,pending=0;
  const finish=()=>micro(()=>{if(!aborted){if(wrote){current=staged;afterCommit?.();}tx.oncomplete?.();}});
  const request=(result,write=false)=>{pending++;const q={result};micro(()=>{
   if(aborted)return;
   if(write&&quota){tx.error=Error("QuotaExceededError");tx.abort();return;}
   if(write)afterAdd?.();
   q.onsuccess?.();pending--;if(!aborted&&!pending)finish();
  });return q;};
  const tx={objectStore:()=>({get:k=>request(k==="migration:"+id?(receipt===null?undefined:copy(receipt)):staged===null?undefined:copy(staged)),
    add(v){if(mode!=="readwrite"||staged!==null)throw Error("ConstraintError");adds++;wrote=true;staged=copy(v);return request(undefined,true);},
    put(){throw Error("Restore must never overwrite");}}),
   abort(){if(aborted)return;aborted=true;micro(()=>tx.onabort?.());}};
  return tx;
 }};
 return {indexedDB:{open(){const q={result:engine};micro(()=>q.onsuccess?.());return q;}},get current(){return copy(current)},get adds(){return adds},
  set:v=>current=copy(v),receipt:v=>receipt=copy(v),quota:v=>quota=v,afterAdd:f=>afterAdd=f,afterCommit:f=>afterCommit=f};
}
async function run(options={},codecOverride=null){
 const {g,b}=build(codecOverride),codec=b.createTransactionalCodec();
 const idle=await fixture(options),active=await fixture(options,"active"),held=await fixture(options,"held");
 const now=Date.now(),raw=await codec.encrypt(id,idle,pass,now),activeFile=await codec.encrypt(id,active,pass,now),heldFile=await codec.encrypt(id,held,pass,now);
 let time=now,epoch=true;
 const opts={...options,now:()=>time},store=legacy(),host=db(),conn=await g.open({indexedDB:host.indexedDB}),guard=()=>epoch;
 const restore=conn.portableRestoration(store,guard,opts),preview=()=>restore.preview(id,raw,pass);
 const a=await preview();assert.deepEqual(a.record,idle);assert.equal(a.destination,"empty");assert.equal(a.expiresAt,now+120000);
 assert.equal(Object.isFrozen(a.record.bundle.records),true);assert.equal(host.current,null);assert.equal(host.adds,0);
 await assert.rejects(()=>restore.commit(copy(a),true),/approval/);await assert.rejects(()=>restore.commit(a,false),/approval/);
 const another=conn.portableRestoration(store,guard,opts);await assert.rejects(()=>another.commit(a,true),/approval/);
 await assert.rejects(()=>restore.preview("456",raw,pass),/account|owner/);
 await assert.rejects(()=>restore.preview(id,raw,"wrong independent recovery phrase"),/Incorrect|passphrase/);
 await assert.rejects(()=>restore.preview(id,"{}",pass),/format|invalid|Invalid/);
 for(const file of [activeFile,heldFile])await assert.rejects(()=>restore.preview(id,file,pass),/Active or held/);
 for(const key of ["torn-city-guide:restore-journal:v1:123","torn-city-guide:calendar-lineage:v1:123","torn-city-guide:revision-observed-delete:v1:123:notes:gym","torn-guide:workspace:v1:events:123","unclassified"]){
  store.setItem(key,"invalid");await assert.rejects(preview,/empty legacy/);store.clear();
 }
 for(const record of [idle,active,held,{...idle,generation:99}]){
  host.set(record);await assert.rejects(preview,/occupied/);assert.deepEqual(host.current,record);
 }
 host.set(null);
 host.receipt({phase:"reviewed-copy"});await assert.rejects(preview,/missing account/);host.receipt(null);
 const orphan=await preview();host.receipt({phase:"reviewed-copy"});
 await assert.rejects(()=>restore.commit(orphan,true),/missing account/);assert.equal(host.current,null);host.receipt(null);
 const stale=await preview();host.set(idle);
 assert.deepEqual(await restore.commit(stale,true),{status:"stale",generation:7,current:true});
 await assert.rejects(()=>restore.commit(stale,true),/approval/);assert.equal(host.adds,0);host.set(null);
 const expired=await preview();time=now+120000;await assert.rejects(()=>restore.commit(expired,true),/expired/);time=now;
 const moved=await preview();epoch=false;await assert.rejects(()=>restore.commit(moved,true),/epoch/);epoch=true;
 const drift=await preview();store.setItem("torn-guide:workspace:v1:inventory-reserves:123","{}");await assert.rejects(()=>restore.commit(drift,true),/empty legacy/);store.clear();
 const full=await preview();host.quota(true);await assert.rejects(()=>restore.commit(full,true),/Quota/);assert.equal(host.current,null);host.quota(false);
 const mid=await preview();host.afterAdd(()=>store.setItem("torn-city-guide:restore-journal:v1:123","pending"));
 await assert.rejects(()=>restore.commit(mid,true),/empty legacy/);assert.equal(host.current,null);store.clear();host.afterAdd(null);
 const lost=await preview();host.afterAdd(()=>{epoch=false;});await assert.rejects(()=>restore.commit(lost,true),/epoch/);assert.equal(host.current,null);epoch=true;host.afterAdd(null);
 const timed=await preview();host.afterAdd(()=>{time=now+5000;});await assert.rejects(()=>restore.commit(timed,true),/expired/);assert.equal(host.current,null);time=now;host.afterAdd(null);
 const good=await preview(),competing=await preview();
 assert.deepEqual(await restore.commit(good,true),{status:"committed",generation:7,current:true});
 assert.deepEqual(host.current,idle);assert.equal(store.length,0);
 assert.deepEqual(await restore.commit(competing,true),{status:"stale",generation:7,current:true});
 await assert.rejects(()=>restore.commit(good,true),/approval/);
 await assert.rejects(preview,/occupied/);assert.deepEqual(host.current,idle);
 await g.verifyPortableRecord(host.current,id,options);conn.close();
 const host2=db(),con2=await g.open({indexedDB:host2.indexedDB}),restore2=con2.portableRestoration(store,guard,opts);
 const v=await restore2.preview(id,raw,pass);
 host2.afterCommit(()=>{epoch=false;});
 assert.deepEqual(await restore2.commit(v,true),{status:"committed",generation:7,current:false});assert.deepEqual(host2.current,idle);
 con2.close();epoch=true;
 console.log("PASS reviewed idle V4 restoration, destination absence, single-use approval, exact add, stale and rollback.");
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
