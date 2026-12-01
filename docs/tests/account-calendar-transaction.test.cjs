"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const {r,l,g,tx}=new Function(["training-recovery.js","account-storage.js","account-revisions.js","account-calendar-lineage.js","account-calendar-journal.js","account-transaction-store.js","account-calendar-transaction.js"].map(read).join("\n")+"\nreturn {r:tornAccountRevisions,l:tornCalendarLineage,g:tornCalendarTransaction,tx:tornAccountTransactionStore};")();
const id="123",at=Date.now(),copy=x=>JSON.parse(JSON.stringify(x)),yes=()=>true;
let n=0;const hashes=new Map(),digest=async v=>{if(!hashes.has(v))hashes.set(v,String(hashes.size+1).padStart(64,"0"));return hashes.get(v);},options={digest,newRevision:()=>String(++n).padStart(32,"0")};
const event=(id,kind="personal",blocking=false)=>({id,kind,title:id,start:at+60000,end:at+120000,blocking,source:"manual"});
const personal=event("personal"),war=event("war","war",true),rehab={...event("rehab","rehab",true),rehabBaseline:null},oldSpend={id:"manual-old",kind:"war",at:at-100*86400000,cost:123,source:"Manual confirmation"};
const value=(record,section)=>record.bundle.records.find(x=>x.section===section).value;
async function fixture(){
 const records=[{section:"activity-spend",value:JSON.stringify([oldSpend])},{section:"calendar-events",value:JSON.stringify([personal,war,rehab])},{section:"notes:gym",value:"keep"}],omitted=[];
 const manifest=await r.observe(r.empty(id),{records,omitted},id,options),lineage=await l.initialize({records,omitted,manifest},id,options);
 return {playerId:id,record:{version:1,playerId:id,generation:1,bundle:{records,omitted,markers:[],manifestRaw:JSON.stringify(manifest),lineageRaw:JSON.stringify(lineage)}},activeTraining:false,heldTraining:false,journalPending:false};
}
// Controlled callbacks only, not actual IndexedDB serialization.
function fakeDatabase(initial){
 let current=copy(initial),puts=0,afterPut=null;
 const micro=fn=>Promise.resolve().then(fn);
 const db={close(){},transaction(){
  let staged=copy(current),aborted=false;
  const finish=()=>micro(()=>{if(!aborted){current=staged;transaction.oncomplete?.();}});
  const request=(result,write=false)=>{
   const req={result};micro(()=>{if(aborted)return;const before=puts;if(write&&afterPut)afterPut();req.onsuccess?.();if(!aborted&&puts===before)finish();});return req;
  };
  const transaction={objectStore:()=>({get:()=>request(staged),put:v=>{puts++;staged=copy(v);return request(undefined,true);}}),
    abort(){if(aborted)return;aborted=true;micro(()=>transaction.onabort?.());}};
  return transaction;
 }};
 return {indexedDB:{open(){const q={result:db};micro(()=>q.onsuccess?.());return q;}},get current(){return copy(current)},get puts(){return puts},afterPut:fn=>afterPut=fn};
}
async function run(){
 let c=await fixture(),initial=copy(c),current=()=>c;
 const prep=(change,mode="ordinary",approved=true,guard=yes,opts=options)=>g.prepare(id,copy(c),change,approved,current,guard,mode,opts);
 const remove=e=>({id:e.id,kind:"remove",before:e,after:null}),add=e=>({id:e.id,kind:"add",before:null,after:e}),edit=(e,next)=>({id:e.id,kind:"edit",before:e,after:next});
 const removed=await prep(remove(personal));
 assert.equal(removed.after.generation,2);assert.deepEqual(c,initial);
 assert.deepEqual(JSON.parse(value(removed.after,"calendar-events")),[war,rehab]);
 assert.equal(value(removed.after,"activity-spend"),value(initial.record,"activity-spend"));
 assert.equal(value(removed.after,"notes:gym"),"keep");
 const tomb=JSON.parse(removed.after.bundle.lineageRaw).entries.find(e=>e.id===personal.id);
 assert.equal(tomb.digest,null);assert.equal(tomb.deletedAtRevision,JSON.parse(removed.after.bundle.manifestRaw).entries.find(e=>e.section==="calendar-events").revision);
 c={...c,record:removed.after};await assert.rejects(()=>prep(add(personal)),/cannot be reused/);
 const fresh=event("fresh"),added=await prep(add(fresh));c={...c,record:added.after};
 const changed=await prep(edit(fresh,{...fresh,title:"edited"}));assert.equal(JSON.parse(value(changed.after,"calendar-events")).at(-1).title,"edited");
 assert.deepEqual(JSON.parse(changed.after.bundle.lineageRaw).entries.find(e=>e.id===personal.id),tomb);
 c=initial;
 await assert.rejects(()=>prep(remove(war)),/Protected/);
 await assert.rejects(()=>prep(remove(rehab),"operational"),/Protected/);
 await assert.rejects(()=>prep(edit(war,{...war,kind:"travel"}),"operational"),/Protected/);
 await assert.rejects(()=>prep(edit(personal,personal)),/Protected/);
 await assert.rejects(()=>prep({...remove(personal),before:{...personal,title:"stale"}}),/review again/);
 await assert.rejects(()=>prep(add(personal)),/review again/);
 await assert.rejects(()=>prep(remove(personal),"ordinary",false),/approval/);
 await assert.rejects(()=>prep(remove(personal),"unknown"),/mode/);
 const changedWar=await prep(edit(war,{...war,title:"Updated war"}),"operational");
 assert.equal(JSON.parse(value(changedWar.after,"calendar-events"))[1].title,"Updated war");
 assert.equal(value(changedWar.after,"activity-spend"),value(initial.record,"activity-spend"));
 for(const flag of ["activeTraining","heldTraining","journalPending"]){c={...initial,[flag]:true};await assert.rejects(()=>prep(remove(personal)),/hold/);}
 c={...initial,playerId:"456"};await assert.rejects(()=>prep(remove(personal)),/foreign/);
 c=initial;let alive=true;
 await assert.rejects(()=>prep(remove(personal),"ordinary",true,()=>alive,{...options,digest:async v=>{alive=false;return digest(v)}}),/epoch/);
 const fake=fakeDatabase(initial.record),db=await tx.open({indexedDB:fake.indexedDB});
 const mutate=()=>db.mutateCalendar(id,copy(c),remove(personal),true,current,yes,options);
 fake.afterPut(()=>{c={...initial,journalPending:true};});
 await assert.rejects(mutate,/hold/);assert.deepEqual(fake.current,initial.record);
 c=initial;fake.afterPut(null);const committed=await mutate();assert.equal(committed.status,"committed");
 const result=fake.current;assert.equal(result.generation,2);
 assert.equal((await mutate()).status,"stale");assert.deepEqual(fake.current,result);
 c={...initial,record:result};const op=await db.mutateOperationalCalendar(id,copy(c),edit(war,{...war,title:"Updated war"}),true,current,yes,options);
 assert.equal(op.status,"committed");assert.equal(fake.current.generation,3);assert.equal(value(fake.current,"activity-spend"),value(initial.record,"activity-spend"));
 const originalManifest=JSON.parse(initial.record.bundle.manifestRaw),finalManifest=JSON.parse(fake.current.bundle.manifestRaw);
 for(const e of originalManifest.entries.filter(e=>e.section!=="calendar-events"))assert.deepEqual(finalManifest.entries.find(x=>x.section===e.section),e);
 db.close();console.log("V4/V5 transactional calendar: single-record mutations, tombstone retention, rehab refusal, protected revisions, holds/epoch, post-put abort and stale CAS passed.");
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
