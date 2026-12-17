"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n+".js"),"utf8");
const {s,r,l,g}=new Function(["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store"].map(read).join("\n")+"\nreturn {s:tornAccountStorage,r:tornAccountRevisions,l:tornCalendarLineage,g:tornAccountTransactionStore};")();
const id="123",section="inventory-reserve-targets",copy=x=>JSON.parse(JSON.stringify(x)),yes=()=>true;
const target=(id,purpose,target)=>({id,purpose,target});
const raw=JSON.stringify({tab:"review",targets:[target(206,"War",4),target(123,"Training",2)],query:"not authority"});
const val=x=>x.bundle.records.find(r=>r.section===section)?.value;
async function fixture(options,{markers=[],targets=null}={}){
 const records=[{section:"calendar-events",value:"[]"},{section:"activity-spend",value:"[]"},{section:"notes:gym",value:"keep"},...(targets===null?[]:[{section,value:JSON.stringify({version:1,targets})}])].sort((a,b)=>a.section.localeCompare(b.section));
 const omitted=[],manifest=await r.observe(r.empty(id),{records,omitted,deleted:markers},id,options),lineage=await l.initialize({records,omitted,manifest},id,options);
 return {playerId:id,record:{version:1,playerId:id,generation:1,bundle:{records,omitted,markers,manifestRaw:JSON.stringify(manifest),lineageRaw:JSON.stringify(lineage)}},journalPending:false,legacyRaw:raw};
}
// Controlled callback harness; not native IndexedDB contention.
function db(initial){
 let current=copy(initial),afterPut=null,afterCommit=null,quota=false;
 const micro=fn=>Promise.resolve().then(fn);
 const engine={close(){},transaction(){
  let staged=copy(current),aborted=false,wrote=false;
  const finish=()=>micro(()=>{if(!aborted){current=staged;if(wrote&&afterCommit)afterCommit();tx.oncomplete?.();}});
  const request=(result,write=false)=>{const q={result};micro(()=>{if(aborted)return;if(write&&quota){tx.error=Error("QuotaExceededError");tx.abort();return;}if(write&&afterPut)afterPut();q.onsuccess?.();if(!aborted&&(write||!wrote))finish();});return q;};
  const tx={objectStore:()=>({get:()=>request(staged),put:v=>{wrote=true;staged=copy(v);return request(undefined,true);}}),abort(){if(aborted)return;aborted=true;micro(()=>tx.onabort?.());}};
  return tx;
 }};
 return {indexedDB:{open(){const q={result:engine};micro(()=>q.onsuccess?.());return q;}},get current(){return copy(current)},afterPut:fn=>afterPut=fn,afterCommit:fn=>afterCommit=fn,quota:v=>quota=v};
}
async function run(options={}){
 let c=await fixture(options),initial=copy(c),guard=yes;
 const prep=(change={kind:"import"},approved=true,review=c)=>g.prepareInventoryReserves(id,review,change,approved,()=>c,guard,options);
 assert.equal(s.knownSection(id,section),true);assert.equal(s.mergePreference(section),false);
 assert.equal(s.sectionForKey(id,"torn-guide:workspace:v1:inventory-reserves:"+id),null);
 const candidate=await prep(),next=candidate.after;
 assert.equal(next.generation,2);assert.deepEqual(c,initial);assert.equal(candidate.assertCurrent(),true);
 assert.deepEqual(JSON.parse(val(next)),{version:1,targets:[target(123,"Training",2),target(206,"War",4)]});
 assert.equal(next.bundle.lineageRaw,initial.record.bundle.lineageRaw);
 for(const row of initial.record.bundle.records)assert.deepEqual(next.bundle.records.find(x=>x.section===row.section),row);
 const a=JSON.parse(initial.record.bundle.manifestRaw),b=JSON.parse(next.bundle.manifestRaw);
 for(const x of a.entries)assert.deepEqual(b.entries.find(y=>y.section===x.section),x);
 assert.equal(b.entries.find(x=>x.section===section).ancestors.length,0);
 await g.verify(next.bundle,id,options);
 await assert.rejects(()=>g.preparePreference(initial.record,id,{section,before:null,after:val(next)},options),/preference/);
 await assert.rejects(()=>prep({kind:"import"},false),/review/);
 await assert.rejects(()=>prep({kind:"replace",targets:[]}),/authority/);
 for(const legacyRaw of [null,"{}",JSON.stringify({tab:"review",targets:[target(1,"War",1),target(1,"War",2)]}),JSON.stringify({tab:"review",targets:[target(1,"War",0)]}),JSON.stringify({tab:"review",targets:[target(1,"War",Number.MAX_SAFE_INTEGER),target(1,"Crime",1)]})]){
  c={...initial,legacyRaw};await assert.rejects(()=>prep());
 }
 c={...initial,legacyRaw:null};const empty=(await prep({kind:"initialize-empty"})).after;
 assert.deepEqual(JSON.parse(val(empty)).targets,[]);
 c=initial;await assert.rejects(()=>prep({kind:"initialize-empty"}),/absent/);
 c={...initial,record:next};await assert.rejects(()=>prep(),/First/);
 await assert.rejects(()=>prep({kind:"replace",targets:[target(206,"War",4),target(123,"Training",2)]}),/unchanged/);
 const changed=(await prep({kind:"replace",targets:[target(206,"War",6)]})).after;
 assert.equal(changed.generation,3);assert.deepEqual(JSON.parse(val(changed)).targets,[target(206,"War",6)]);
 assert.equal(JSON.parse(changed.bundle.manifestRaw).entries.find(x=>x.section===section).ancestors[0],b.entries.find(x=>x.section===section).revision);
 const cleared=(await prep({kind:"replace",targets:[]})).after;assert.deepEqual(JSON.parse(val(cleared)).targets,[]);
 c=await fixture(options,{markers:[section]});await assert.rejects(()=>prep(),/Deleted/);
 c={...initial,journalPending:true};await assert.rejects(()=>prep(),/hold/);
 c={...initial,record:{...initial.record,trainingState:{kind:"active",stageRaw:null}}};await assert.rejects(()=>prep(),/record/);
 c=initial;guard=()=>false;await assert.rejects(()=>prep(),/epoch/);guard=yes;
 c=copy(initial);const stale=await prep();c.legacyRaw=raw+" ";assert.throws(()=>stale.assertCurrent(),/changed/);
 c=copy(initial);const fake=db(initial.record),conn=await g.open({indexedDB:fake.indexedDB});
 const write=()=>conn.editInventoryReserves(id,c,{kind:"import"},true,()=>c,()=>guard(),options);
 fake.quota(true);await assert.rejects(write,/Quota/);assert.deepEqual(fake.current,initial.record);fake.quota(false);
 fake.afterPut(()=>{c={...c,legacyRaw:raw+" "};});await assert.rejects(write,/changed/);assert.deepEqual(fake.current,initial.record);fake.afterPut(null);
 c=copy(initial);const committed=await write();assert.deepEqual(committed,{status:"committed",generation:2,current:true});
 assert.equal(fake.current.generation,2);assert.deepEqual(JSON.parse(val(fake.current)),JSON.parse(val(next)));
 const retry=await write();assert.deepEqual(retry,{status:"stale",generation:2,current:true});
 conn.close();
 c=copy(initial);const other=db(initial.record),con=await g.open({indexedDB:other.indexedDB});
 other.afterCommit(()=>{guard=()=>false;});const completed=await con.editInventoryReserves(id,c,{kind:"import"},true,()=>c,()=>guard(),options);
 assert.deepEqual(completed,{status:"committed",generation:2,current:false});con.close();
 console.log("PASS protected inventory reservation import, explicit empty, revision ancestry, exact CAS and controlled failure rollback.");
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
