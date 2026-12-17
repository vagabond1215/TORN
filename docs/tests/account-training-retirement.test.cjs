"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=name=>fs.readFileSync(path.join(__dirname,"..",name+".js"),"utf8");
const {r,l,g,t,recovery,life,expense}=new Function(["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store","account-training-retirement","account-training-lifecycle","account-expense-transaction"].map(read).join("\n")+"\nreturn {r:tornAccountRevisions,l:tornCalendarLineage,g:tornAccountTransactionStore,t:tornTrainingRetirement,recovery:tornTrainingRecovery,life:tornTrainingLifecycle,expense:tornExpenseTransaction};")();
const id="123",now=Date.now(),started=now-60000,yes=()=>true,copy=x=>JSON.parse(JSON.stringify(x));
const sess="training-session-review",hist="training-cycle-history",spend="training-spend-estimates";
const old={started:started-100*86400000,at:started-100*86400000+10,cost:50};
const actual={id:"manual-old",kind:"war",at:old.at,cost:123,source:"Manual confirmation"};
function session({cost=900,index=1,confirmedSpend=100,held=false,free=false}={}){
 const before={energy:150,happy:5000,drug:0,booster:0,stat:1000};
 const after={...before,energy:400,drug:1000};
 const train={type:"train",at:10,end:10,quantity:1,energy:10,before:free?before:after,after:{...(free?before:after),energy:(free?150:400)-10,stat:1010},reason:null};
 const actions=free?[train]:[{type:"xanax",at:0,end:0,quantity:1,energy:null,before,after,reason:null},train];
 const completed=Object.fromEntries(Array.from({length:index},(_,i)=>[i,held?null:started+100+i]));
 return {version:1,label:free?"Natural training":"Maximum Energy",source:free?"natural":"optimal-budget",stat:"Strength",statKey:"strength",budget:900,excludeOwned:true,confirmedSpend,periods:[1,7,28].map(days=>({days,gain:null,value:null,energy:null,costs:null})),drugRisk:!free,started,index,actions,cycleSpend:cost,notBefore:0,completed,timing:{xanaxCD:1000,ecstasyCD:1000,boosterCap:86400,candyCD:100,dvdCD:100},gym:{name:"Gym",energy:10},maxEnergy:150,...(index?(held?{recovered:Object.fromEntries(Array.from({length:index},(_,i)=>[i,true]))}:{lastConfirmed:started+100+index-1}):{})};
}
const value=(record,section)=>record.bundle.records.find(x=>x.section===section)?.value;
const rows=(record,section)=>JSON.parse(value(record,section)??"[]");
async function fixture(s,options,{held=false,ledger=[old],history=[],generation=1,markers=[]}={}){
 const records=[{section:"activity-spend",value:JSON.stringify([actual])},{section:"calendar-events",value:"[]"},{section:"notes:gym",value:"keep"},{section:sess,value:JSON.stringify(s)},{section:spend,value:JSON.stringify(ledger)},{section:hist,value:JSON.stringify(history)}].sort((a,b)=>a.section.localeCompare(b.section));
 const omitted=[],manifest=await r.observe(r.empty(id),{records,omitted,deleted:markers},id,options),lineage=await l.initialize({records,omitted,manifest},id,options);
 const trainingState={kind:held?"held":"active",stageRaw:held?recovery.stageValue(id,s,now-1000,now):null};
 return {playerId:id,record:{version:1,playerId:id,generation,bundle:{records,omitted,markers,manifestRaw:JSON.stringify(manifest),lineageRaw:JSON.stringify(lineage)},trainingState},journalPending:false};
}
// Controlled request callbacks: not actual IndexedDB or a cross-tab test.
function fakeDatabase(initial){
 let current=copy(initial),afterPut=null,afterCommit=null,quota=false;
 const micro=fn=>Promise.resolve().then(fn);
 const db={close(){},transaction(){
  let staged=copy(current),aborted=false,wrote=false;
  const finish=()=>micro(()=>{if(!aborted){current=staged;if(wrote&&afterCommit)afterCommit();transaction.oncomplete?.();}});
  const request=(result,write=false)=>{
   const req={result};micro(()=>{if(aborted)return;if(write&&quota){transaction.error=Error("QuotaExceededError");transaction.abort();return;}
     if(write&&afterPut)afterPut();req.onsuccess?.();if(!aborted&&(write||!wrote))finish();});return req;
  };
  const transaction={objectStore:()=>({get:()=>request(staged),put:v=>{wrote=true;staged=copy(v);return request(undefined,true);}}),
    abort(){if(aborted)return;aborted=true;micro(()=>transaction.onabort?.());}};
  return transaction;
 }};
 return {indexedDB:{open(){const q={result:db};micro(()=>q.onsuccess?.());return q;}},get current(){return copy(current)},afterPut:fn=>afterPut=fn,afterCommit:fn=>afterCommit=fn,quota:v=>quota=v};
}
async function run(options={}){
 let c=await fixture(session(),options),initial=copy(c),guard=yes;
 const prepare=(review=c,approved=true)=>t.prepare(id,review,approved,()=>c,guard,options);
 const first=await prepare();
 assert.deepEqual(c,initial);assert.equal(first.after.generation,2);assert.equal(first.estimateAdded,true);
 assert.equal(first.after.trainingState,undefined);assert.equal(value(first.after,sess),undefined);
 const a=rows(first.after,hist)[0];assert.deepEqual(a.confirmed,session().actions.slice(0,1));assert.deepEqual(a.completed,session().completed);
 assert.equal(a.retirement.sessionRaw,value(initial.record,sess));assert.equal(a.confirmedSpend,100);assert.equal(a.reservedSpend,900);
 assert.deepEqual(rows(first.after,spend),[old,{started,at:a.ended,cost:900}]);
 assert.equal(value(first.after,"activity-spend"),value(initial.record,"activity-spend"));assert.equal(value(first.after,"notes:gym"),"keep");
 assert.equal(first.after.bundle.lineageRaw,initial.record.bundle.lineageRaw);
 assert.ok(first.after.bundle.markers.includes(sess));
 const beforeManifest=JSON.parse(initial.record.bundle.manifestRaw),afterManifest=JSON.parse(first.after.bundle.manifestRaw);
 assert.equal(afterManifest.entries.find(e=>e.section===sess).digest,null);
 for(const e of beforeManifest.entries){
  const next=afterManifest.entries.find(n=>n.section===e.section);
  if([sess,hist,spend].includes(e.section))assert.equal(next.ancestors[0],e.revision);
  else assert.deepEqual(next,e);
 }
 await assert.rejects(()=>g.verify(initial.record.bundle,id,options),/training/);
 await assert.rejects(()=>prepare(c,false),/review/);
 await assert.rejects(()=>prepare({...c,journalPending:true}),/context changed/);
 c={...initial,journalPending:true};await assert.rejects(()=>prepare(),/hold/);
 c={...initial,playerId:"456"};await assert.rejects(()=>prepare(),/owner/);
 c=initial;guard=()=>false;await assert.rejects(()=>prepare(),/epoch/);guard=yes;
 c={...initial,record:{...initial.record,generation:Number.MAX_SAFE_INTEGER}};await assert.rejects(()=>prepare(),/exhausted/);
 c=initial;await assert.rejects(()=>prepare({...initial,record:{...initial.record,generation:2}}),/context changed/);
 c=await fixture(session({free:true,cost:0,confirmedSpend:0}),options);let result=await prepare();
 assert.equal(result.estimateAdded,false);assert.equal(value(result.after,spend),value(c.record,spend));
 c=await fixture(session({cost:null,confirmedSpend:0}),options);result=await prepare();assert.equal(result.estimateAdded,false);assert.equal(rows(result.after,hist)[0].reservedSpend,null);
 c=await fixture(session({cost:null,confirmedSpend:75}),options);result=await prepare();assert.equal(rows(result.after,spend).at(-1).cost,75);
 c=await fixture(session({index:2,confirmedSpend:1200}),options);result=await prepare();assert.equal(rows(result.after,spend).at(-1).cost,1200);assert.equal(rows(result.after,hist)[0].confirmed.length,2);
 const bad=copy(session());bad.completed={};await assert.rejects(()=>fixture(bad,options),/invalid section/);
 c=await fixture(session(),options,{markers:[hist]});await assert.rejects(()=>prepare(),/Deleted training history/);
 c=await fixture(session({index:0,confirmedSpend:0}),options);result=await prepare();assert.equal(result.estimateAdded,false);assert.deepEqual(rows(result.after,hist)[0].confirmed,[]);
 c=await fixture(session({index:0,confirmedSpend:100}),options);await assert.rejects(()=>prepare(),/inconsistent/);
 c=await fixture(session({held:true}),options,{held:true});result=await prepare();
 assert.equal(rows(result.after,hist)[0].retirement.stageRaw,c.record.trainingState.stageRaw);assert.equal(rows(result.after,hist)[0].completed[0],null);
 assert.equal(recovery.validHistory(rows(result.after,hist),Date.now(),"456"),false);
 const altered=rows(result.after,hist);altered[0].completed[0]=started+100;assert.equal(recovery.validHistory(altered,Date.now(),id),false);
 const late=rows(result.after,hist);late[0].retirement.stageRaw=JSON.stringify({...JSON.parse(late[0].retirement.stageRaw),restoredAt:late[0].ended+1});
 assert.equal(recovery.validHistory(late,late[0].ended+1,id),false);
 c={...c,record:{...c.record,trainingState:{kind:"held",stageRaw:null}}};await assert.rejects(()=>prepare(),/held recovery/);
 c=await fixture(session(),options,{ledger:[old,{started,at:started+200,cost:900}]});result=await prepare();assert.equal(result.estimateAdded,false);assert.equal(value(result.after,spend),value(c.record,spend));
 c=await fixture(session(),options,{ledger:[old,{started,at:started+200,cost:901}]});await assert.rejects(()=>prepare(),/Conflicting previous/);
 c=await fixture(session(),options,{ledger:[old,{started:started+10,at:started+200,cost:50,action:"candy",source:"Manual action estimate"}]});await assert.rejects(()=>prepare(),/Overlapping/);
 const refill=session();refill.drugRisk=false;refill.actions[0]={...refill.actions[0],type:"refill",after:{...refill.actions[0].after,drug:0}};
 // Separate interval, same UTC refill day: no duplicate reservation.
 const dayStart=Math.floor((started+100)/86400000)*86400000;
 const otherRefill={started:dayStart,at:dayStart+1,cost:25,action:"refill",source:"Manual action estimate"};
 // Guard against a test started exactly at midnight; make a same-day
 // receipt after the reviewed completion if the earlier point is unavailable.
 if(otherRefill.at>=started){otherRefill.started=started+99;otherRefill.at=started+100;}
 c=await fixture(refill,options,{ledger:[old,otherRefill]});await assert.rejects(()=>prepare(),/Overlapping/);
 const legacy={...a};delete legacy.retirement;
 c=await fixture(session(),options,{history:[legacy]});result=await prepare();assert.equal(rows(result.after,hist).length,1);assert.equal(rows(result.after,hist)[0].ended,legacy.ended);
 c=await fixture(session(),options,{history:[{...legacy,confirmedSpend:101}]});await assert.rejects(()=>prepare(),/Conflicting existing/);
 const full=Array.from({length:30},(_,i)=>({...legacy,started:started-1000-i,ended:started+1000,completed:{0:started+100}}));
 c=await fixture(session(),options,{history:full});await assert.rejects(()=>prepare(),/archive full/);
 const fullLedger=Array.from({length:2000},(_,i)=>({started:started-100000-i,at:started-90000-i,cost:1}));
 c=await fixture(session(),options,{ledger:fullLedger});await assert.rejects(()=>prepare(),/invalid section/);
 c=initial;const fake=fakeDatabase(initial.record),db=await g.open({indexedDB:fake.indexedDB});
 assert.deepEqual((await db.readTrainingRetirement(id,yes,options)).record,initial.record);
 await assert.rejects(()=>db.read(id,yes,options),/authoritative/);
 const retire=()=>db.retireTraining(id,copy(c),true,()=>c,guard,options);
 fake.afterPut(()=>{c={...initial,journalPending:true};});await assert.rejects(retire,/hold/);assert.deepEqual(fake.current,initial.record);
 c=initial;
 let alive=true;guard=()=>alive;fake.afterPut(()=>{alive=false;});await assert.rejects(retire,/epoch/);assert.deepEqual(fake.current,initial.record);
 alive=true;fake.afterPut(null);fake.quota(true);await assert.rejects(retire,/Quota/);assert.deepEqual(fake.current,initial.record);
 fake.quota(false);fake.afterCommit(()=>{alive=false;});const committed=await retire();assert.equal(committed.status,"committed");assert.equal(committed.current,false);
 alive=true;fake.afterCommit(null);const durable=fake.current;assert.equal(durable.generation,2);
 assert.equal((await retire()).status,"stale");assert.deepEqual(fake.current,durable);
 c={...initial,record:durable};await assert.rejects(retire,/active or held/);
 assert.deepEqual((await db.read(id,yes,options)).record,durable);db.close();
 await uncertainRun(options);
 console.log("PASS retirement proof, paid/free/unknown/partial cycles, prior receipts, archive and ledger capacity, owner/hold/epoch, lineage, controlled abort/quota and stale CAS.");
}
async function uncertainRun(options){
 let c,guard=yes;
 const prepare=(review=c,approved=true)=>t.prepare(id,review,approved,()=>c,guard,options,true);
 const review=async(s,fixtureOptions={},category="legacy-unattributed")=>{
   const base=await fixture(s,options,fixtureOptions);
   return {...base,decision:{kind:"archiveUncertain",started:s.started,index:s.index,at:Date.now(),reason:"Historical actions cannot be attributed reliably",category,attestedUnresolved:true}};
 };
 const legacy=session({index:2,confirmedSpend:100}),original=await review(legacy);
 c=original;const result=await prepare(),archived=rows(result.after,hist)[0];
 assert.deepEqual(archived.confirmed,[]);assert.deepEqual(archived.completed,{});assert.equal(archived.confirmedSpend,0);
 assert.equal(archived.reservedSpend,900);assert.equal(rows(result.after,spend).at(-1).cost,900);
 assert.deepEqual(archived.retirement.disposition,original.decision);
 assert.equal(archived.retirement.sessionRaw,value(original.record,sess));
 assert.deepEqual(JSON.parse(archived.retirement.sessionRaw),legacy);
 assert.equal(result.after.generation,2);assert.equal(result.after.trainingState,undefined);
 assert.equal(value(result.after,"activity-spend"),value(original.record,"activity-spend"));
 assert.equal(result.after.bundle.lineageRaw,original.record.bundle.lineageRaw);
 assert.ok(result.after.bundle.markers.includes(sess));
 assert.equal(recovery.validHistory([archived],Date.now(),"456"),false);
 for(const mutate of [a=>a.confirmed=legacy.actions,a=>a.completed=legacy.completed,a=>a.confirmedSpend=100,
   a=>delete a.retirement.disposition,a=>a.retirement.disposition.category="mixed-prefix",
   a=>a.retirement.disposition.index--,a=>a.retirement.disposition.at=a.ended+1,a=>a.retirement.disposition.attestedUnresolved=false]){
   const x=copy(archived);mutate(x);assert.equal(recovery.validHistory([x],Date.now()+1000,id),false);
 }
 assert.equal(recovery.archivedRefillConflict(archived,archived.ended),true);
 assert.equal(recovery.archivedRefillConflict(archived,archived.ended+86400000),false);
 for(const patch of [{category:"mixed-prefix"},{index:1},{started:started+1},{reason:""},{attestedUnresolved:false},
  {at:started-1},{at:Date.now()+10000}]){
  c={...original,decision:{...original.decision,...patch}};await assert.rejects(()=>prepare(),/disposition/);
 }
 c=original;await assert.rejects(()=>prepare(c,false),/review/);
 c={...original,journalPending:true};await assert.rejects(()=>prepare(),/hold/);
 c=original;guard=()=>false;await assert.rejects(()=>prepare(),/epoch/);guard=yes;
 c=await review(session({index:0,confirmedSpend:0}));await assert.rejects(()=>prepare(),/disposition/);
 c=await review(session({held:true}),{held:true});const held=await prepare(),h=rows(held.after,hist)[0];
 assert.equal(h.retirement.stageRaw,c.record.trainingState.stageRaw);assert.deepEqual(h.confirmed,[]);assert.deepEqual(h.completed,{});
 const typed=session({index:1,confirmedSpend:100});typed.manualConfirmations={0:{at:typed.completed[0],estimatedCost:100}};
 const train=typed.actions[1],candy={...train,type:"candy",energy:null,before:train.after,after:{...train.after,happy:5025,booster:100},at:20,end:20};
 typed.actions.push(candy);
 c=await review(typed,{},"mixed-prefix");const mixed=await prepare(),m=rows(mixed.after,hist)[0];
 assert.deepEqual(m.confirmed,typed.actions.slice(0,1));assert.deepEqual(m.completed,typed.completed);
 assert.equal(m.confirmedSpend,100);assert.equal(m.retirement.sessionRaw,JSON.stringify(typed));
 assert.equal(m.retirement.disposition.category,"mixed-prefix");
 const b=copy(typed);b.actions=b.actions.slice(0,2);
 const stamp=started+12000;
 b.observationBaseline={playerId:id,source:"API",statKey:"strength",sample:{at:stamp,barAt:stamp,cdAt:stamp+100,statAt:stamp+200,refillAt:stamp+300,energy:400,cap:150,happy:5000,maxHappy:5000,drug:1000,booster:0,stat:1000,refillUsed:false}};
 c=await review(b,{},"unresolved-baseline");const baseline=await prepare(),br=rows(baseline.after,hist)[0];
 assert.deepEqual(JSON.parse(br.retirement.sessionRaw).observationBaseline,b.observationBaseline);
 assert.deepEqual(br.confirmed,b.actions.slice(0,1));
 c=await review(legacy,{ledger:[old,{started,at:started+200,cost:900}]});const existing=await prepare();
 assert.equal(existing.estimateAdded,false);assert.equal(value(existing.after,spend),value(c.record,spend));
 c=await review(legacy,{ledger:[old,{started,at:started+200,cost:901}]});await assert.rejects(()=>prepare(),/Conflicting previous/);
 const stale=await review(legacy);const realNow=Date.now;try{Date.now=()=>stale.decision.at+121000;c=stale;await assert.rejects(()=>prepare(),/Fresh uncertain/);}finally{Date.now=realNow;}
 // No rolling estimate may silently reinterpret the archived interval.
 const e={playerId:id,record:result.after,activeTraining:false,heldTraining:false,journalPending:false,
   entry:{started:started+10,at:started+200,action:"candy",cost:5,source:"Manual action estimate"}};
 await assert.rejects(()=>expense.prepare(id,e,true,()=>e,yes,spend),/Uncertain archived/);
 const sameDay={...e,entry:{...e.entry,action:"refill",started:archived.ended+1,at:archived.ended+2}};
 // Ensure same UTC day when the fixture happens to run near midnight.
 if(Math.floor(sameDay.entry.at/86400000)===Math.floor(archived.ended/86400000))
  await assert.rejects(()=>expense.prepare(id,sameDay,true,()=>sameDay,yes,spend),/Uncertain archived/);
 const fake=fakeDatabase(original.record),db=await g.open({indexedDB:fake.indexedDB});
 c=original;const save=()=>db.retireUncertainTraining(id,copy(c),true,()=>c,guard,options);
 fake.afterPut(()=>{c={...original,journalPending:true};});await assert.rejects(()=>save(),/hold/);assert.deepEqual(fake.current,original.record);
 c=original;fake.afterPut(null);fake.quota(true);await assert.rejects(()=>save(),/Quota/);assert.deepEqual(fake.current,original.record);
 fake.quota(false);assert.equal((await save()).status,"committed");const durable=fake.current;
 assert.equal((await save()).status,"stale");assert.deepEqual(fake.current,durable);
 assert.deepEqual((await db.read(id,yes,options)).record,durable);db.close();
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
