"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n+".js"),"utf8");
const {s,r,l,g}=new Function(["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store"].map(read).join("\n")+"\nreturn {s:tornAccountStorage,r:tornAccountRevisions,l:tornCalendarLineage,g:tornAccountTransactionStore};")();
const id="123",section="activity-commitment-review",copy=x=>JSON.parse(JSON.stringify(x)),now=Date.now();
const val=x=>x.bundle.records.find(r=>r.section===section)?.value;
const raw=JSON.stringify({tab:"halloween",eventPlans:{halloween2026:{targets:{xanax:9}}},resourcePlan:{xanax:20,points:90}});
const change={expiresAt:now+3600000,domains:{crime:{attested:true,claims:[]},events:{attested:true,claims:[{id:"event-x",itemId:206,quantity:4}]},general:{attested:true,claims:[{id:"points",itemId:null,quantity:30}]}}};
async function fixture(options,{markers=[],targets=true}={}){
 const records=[{section:"calendar-events",value:"[]"},{section:"activity-spend",value:"[]"},...(targets?[{section:"inventory-reserve-targets",value:'{"version":1,"targets":[]}'}]:[])].sort((a,b)=>a.section.localeCompare(b.section));
 const omitted=[],manifest=await r.observe(r.empty(id),{records,omitted,deleted:markers},id,options),lineage=await l.initialize({records,omitted,manifest},id,options);
 return {playerId:id,record:{version:1,playerId:id,generation:1,bundle:{records,omitted,markers,manifestRaw:JSON.stringify(manifest),lineageRaw:JSON.stringify(lineage)}},journalPending:false,eventWorkspaceRaw:raw};
}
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
 let c=await fixture(options),initial=copy(c),current=true,clock=now;
 const opts={...options,now:()=>clock},guard=()=>current;
 const prep=(d=change,approved=true,review=c)=>g.prepareActivityCommitments(id,review,d,approved,()=>c,guard,opts);
 assert.equal(s.knownSection(id,section),true);assert.equal(s.mergePreference(section),false);
 const cand=await prep(),next=cand.after,review=JSON.parse(val(next));
 assert.equal(next.generation,2);assert.equal(cand.assertCurrent(),true);assert.deepEqual(c,initial);
 assert.deepEqual(review.domains,change.domains);assert.equal(review.domains.events.claims[0].quantity,4);
 assert.equal(review.basis.eventDigest.length,64);assert.equal(val(next).includes("resourcePlan"),false);
 assert.deepEqual(review.basis,await g.activityReviewBasis(initial.record.bundle,raw,options));
 assert.equal(next.bundle.lineageRaw,initial.record.bundle.lineageRaw);
 await g.verify(next.bundle,id,options);
 for(const e of JSON.parse(initial.record.bundle.manifestRaw).entries)
  assert.deepEqual(JSON.parse(next.bundle.manifestRaw).entries.find(x=>x.section===e.section),e);
 await assert.rejects(()=>g.preparePreference(initial.record,id,{section,before:null,after:val(next)},options),/preference/);
 await assert.rejects(()=>prep(change,false),/Explicit/);
 for(const mutate of [
 d=>delete d.domains.crime,d=>d.domains.crime.attested=false,d=>d.domains.events.claims.push(copy(d.domains.events.claims[0])),
 d=>d.domains.general.claims[0].id="event-x",d=>d.domains.general.claims[0].quantity=0,
 d=>d.domains.general.claims[0].itemId="206",d=>d.domains.general.claims[0].quantity=Number.MAX_SAFE_INTEGER+1,
 d=>d.expiresAt=now,d=>d.expiresAt=now+86400001,d=>d.domains.events.claims[0].id="__proto__",
 d=>d.domains.events.claims[0].kind="projection"
 ]){const d=copy(change);mutate(d);await assert.rejects(()=>prep(d));}
 c={...initial,eventWorkspaceRaw:null};const empty=await prep({expiresAt:change.expiresAt,domains:Object.fromEntries(["crime","events","general"].map(k=>[k,{attested:true,claims:[]}]))});
 assert.equal(JSON.parse(val(empty.after)).basis.eventDigest,null);
 c={...initial,eventWorkspaceRaw:"{"};await assert.rejects(()=>prep());
 c=await fixture(options,{targets:false});await assert.rejects(()=>prep(),/inventory/);
 c=await fixture(options,{markers:[section]});await assert.rejects(()=>prep(),/Deleted/);
 c={...initial,journalPending:true};await assert.rejects(()=>prep(),/hold/);
 c={...initial,record:{...initial.record,trainingState:{kind:"active",stageRaw:null}}};await assert.rejects(()=>prep(),/record/);
 c=copy(initial);const stale=await prep();c.eventWorkspaceRaw=raw+" ";assert.throws(()=>stale.assertCurrent(),/changed/);
 c=copy(initial);const timed=await prep();clock=change.expiresAt;assert.throws(()=>timed.assertCurrent(),/expired/);clock=now;
 c=copy(initial);const epoch=await prep();current=false;assert.throws(()=>epoch.assertCurrent(),/epoch/);current=true;
 c=copy(initial);const fake=db(initial.record),conn=await g.open({indexedDB:fake.indexedDB});
 const write=()=>conn.reviewActivityCommitments(id,c,change,true,()=>c,guard,opts);
 fake.quota(true);await assert.rejects(write,/Quota/);assert.deepEqual(fake.current,initial.record);fake.quota(false);
 fake.afterPut(()=>{c={...c,eventWorkspaceRaw:raw+" "};});await assert.rejects(write,/changed/);assert.deepEqual(fake.current,initial.record);fake.afterPut(null);
 c=copy(initial);assert.deepEqual(await write(),{status:"committed",generation:2,current:true});
 assert.deepEqual(await write(),{status:"stale",generation:2,current:true});conn.close();
 c={...initial,record:next};clock=now+1000;const renewed=await prep();
 assert.equal(renewed.after.generation,3);
 assert.equal(JSON.parse(renewed.after.bundle.manifestRaw).entries.find(x=>x.section===section).ancestors[0],JSON.parse(next.bundle.manifestRaw).entries.find(x=>x.section===section).revision);
 console.log("PASS protected manual activity review, explicit coverage, revision binding, expiry, CAS and rollback.");
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
