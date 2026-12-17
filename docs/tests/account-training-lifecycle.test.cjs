"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n+".js"),"utf8");
const {r,l,g,t,retire,recovery}=new Function(["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store","account-training-retirement","account-training-lifecycle"].map(read).join("\n")+"\nreturn {r:tornAccountRevisions,l:tornCalendarLineage,g:tornAccountTransactionStore,t:tornTrainingLifecycle,retire:tornTrainingRetirement,recovery:tornTrainingRecovery};")();
const id="123",now=Date.now(),started=now-60000,yes=()=>true,copy=x=>JSON.parse(JSON.stringify(x));
const sess="training-session-review",hist="training-cycle-history",spend="training-spend-estimates";
const old={started:started-100*86400000,at:started-100*86400000+10,cost:50};
const actual={id:"manual-old",kind:"war",at:old.at,cost:123,source:"Manual confirmation"};
const state={energy:150,happy:5000,drug:0,booster:0,stat:1000},boost={...state,energy:400,drug:1000};
const xanax={type:"xanax",at:0,end:0,quantity:1,energy:null,before:state,after:boost,reason:null};
const train={type:"train",at:10,end:10,quantity:1,energy:10,before:boost,after:{...boost,energy:390,stat:1010},reason:null};
const refill={...xanax,type:"refill",after:{...boost,drug:0}};
const session={version:1,label:"Maximum Energy",source:"optimal-budget",stat:"Strength",statKey:"strength",budget:900,excludeOwned:true,confirmedSpend:0,periods:[1,7,28].map(days=>({days,gain:null,value:null,energy:null,costs:null})),drugRisk:true,started,index:0,actions:[xanax,train],cycleSpend:900,notBefore:0,completed:{},timing:{xanaxCD:1000,ecstasyCD:1000,boosterCap:86400,candyCD:100,dvdCD:100},gym:{name:"Gym",energy:10},maxEnergy:150};
const val=(record,section)=>record.bundle.records.find(x=>x.section===section)?.value;
const rows=(record,section)=>JSON.parse(val(record,section)??"[]");
async function fixture(options,{ledger=[old],history=[],markers=[],generation=1,held=false}={}){
 const records=[{section:"activity-spend",value:JSON.stringify([actual])},{section:"calendar-events",value:"[]"},{section:"notes:gym",value:"keep"},{section:spend,value:JSON.stringify(ledger)},{section:hist,value:JSON.stringify(history)},...(held?[{section:sess,value:JSON.stringify(session)}]:[])].sort((a,b)=>a.section.localeCompare(b.section));
 const omitted=[],manifest=await r.observe(r.empty(id),{records,omitted,deleted:markers},id,options),lineage=await l.initialize({records,omitted,manifest},id,options);
 const record={version:1,playerId:id,generation,bundle:{records,omitted,markers,manifestRaw:JSON.stringify(manifest),lineageRaw:JSON.stringify(lineage)},...(held?{trainingState:{kind:"held",stageRaw:recovery.stageValue(id,session,now-1000,now)}}:{})};
 return {playerId:id,record,journalPending:false,decision:{kind:"create",session:copy(session)}};
}
function decision(record,at=started+100,estimatedCost=100){
 const s=JSON.parse(val(record,sess));
 return {playerId:id,record,journalPending:false,decision:{kind:"confirm",started:s.started,index:s.index,action:s.actions[s.index],at,estimatedCost}};
}
// Controlled callbacks: not a native contention or quota test.
function fakeDatabase(initial){
 let current=copy(initial),afterPut=null,afterCommit=null,quota=false;
 const micro=fn=>Promise.resolve().then(fn);
 const db={close(){},transaction(){
  let staged=copy(current),aborted=false,wrote=false;
  const finish=()=>micro(()=>{if(!aborted){current=staged;if(wrote&&afterCommit)afterCommit();transaction.oncomplete?.();}});
  const request=(result,write=false)=>{const req={result};micro(()=>{if(aborted)return;if(write&&quota){transaction.error=Error("QuotaExceededError");transaction.abort();return;}
    if(write&&afterPut)afterPut();req.onsuccess?.();if(!aborted&&(write||!wrote))finish();});return req;};
  const transaction={objectStore:()=>({get:()=>request(staged),put:v=>{wrote=true;staged=copy(v);return request(undefined,true);}}),abort(){if(aborted)return;aborted=true;micro(()=>transaction.onabort?.());}};
  return transaction;
 }};
 return {indexedDB:{open(){const q={result:db};micro(()=>q.onsuccess?.());return q;}},get current(){return copy(current)},afterPut:fn=>afterPut=fn,afterCommit:fn=>afterCommit=fn,quota:v=>quota=v};
}
async function run(options={}){
 let c=await fixture(options),initial=copy(c),guard=yes;
 const prep=(mode="create",review=c,approved=true)=>t.prepare(id,review,approved,()=>c,guard,mode,options);
 const first=await prep(),active=first.after,s0=JSON.parse(val(active,sess));
 assert.deepEqual(c,initial);assert.equal(active.generation,2);assert.deepEqual(active.trainingState,{kind:"active",stageRaw:null});
 assert.deepEqual(s0.actions,session.actions);assert.deepEqual(s0.manualConfirmations,{});assert.equal(s0.index,0);assert.equal(s0.confirmedSpend,0);
 assert.equal(s0.notBefore,started);assert.equal(active.bundle.lineageRaw,initial.record.bundle.lineageRaw);
 for(const row of initial.record.bundle.records)assert.equal(val(active,row.section),row.value);
 const prior=JSON.parse(initial.record.bundle.manifestRaw).entries,after=JSON.parse(active.bundle.manifestRaw).entries;
 for(const e of prior)assert.deepEqual(after.find(x=>x.section===e.section),e);
 await assert.rejects(()=>prep("create",c,false),/review/);
 await assert.rejects(()=>prep("create",{...c,decision:{...c.decision,session:{...session,budget:901}}}),/context changed/);
 c={...initial,journalPending:true};await assert.rejects(()=>prep(),/hold/);
 c={...initial,playerId:"456"};await assert.rejects(()=>prep(),/owner/);
 c=initial;guard=()=>false;await assert.rejects(()=>prep(),/epoch/);guard=yes;
 for(const patch of [{index:1,completed:{0:started+100},lastConfirmed:started+100},{confirmedSpend:1},{started:now+1000},{started:now-600000},{watch:{index:0,sample:null,issue:"hold"}},{manualConfirmations:{}},{deadline:now-1}]){
  c={...initial,decision:{kind:"create",session:{...session,...patch}}};await assert.rejects(()=>prep(),/unstarted|deadline/);
 }
 c=await fixture(options,{generation:Number.MAX_SAFE_INTEGER});await assert.rejects(()=>prep(),/exhausted/);
 c=await fixture(options,{markers:[spend]});await assert.rejects(()=>prep(),/Deleted training history/);
 c=await fixture(options,{ledger:[old,{started:started-100,at:started,cost:20}]});await assert.rejects(()=>prep(),/overlaps/);
 const fullLedger=Array.from({length:2000},(_,i)=>({started:started-100000-i,at:started-90000-i,cost:1}));
 c=await fixture(options,{ledger:fullLedger});await assert.rejects(()=>prep(),/ledger full/);
 const past=Array.from({length:30},(_,i)=>({started:started-100000-i,ended:started-90000-i,reason:"Energy review",label:"Maximum Energy",confirmed:[],completed:{},confirmedSpend:0,reservedSpend:null}));
 c=await fixture(options,{history:past});await assert.rejects(()=>prep(),/archive full/);
 c=await fixture(options,{held:true});await assert.rejects(()=>prep(),/Active or held/);c={...c,decision:decision(c.record).decision};await assert.rejects(()=>prep("confirm"),/Held/);
 c={...initial,record:active};await assert.rejects(()=>prep(),/Active or held/);
 c=decision(active);const second=await prep("confirm"),s1=JSON.parse(val(second.after,sess));
 assert.equal(second.after.generation,3);assert.equal(s1.index,1);assert.equal(s1.confirmedSpend,100);
 assert.deepEqual(s1.completed,{0:started+100});assert.deepEqual(s1.manualConfirmations,{0:{at:started+100,estimatedCost:100}});
 assert.equal(s1.drugUntil,started+100+1000000);assert.equal(s1.notBefore,started+10100);assert.deepEqual(s1.actions,s0.actions);
 c={...initial,decision:{kind:"create",session:{...session,actions:[xanax,{...xanax,at:1,end:1}]}}};
 const drugPlan=await prep();c=decision(drugPlan.after,started+100,null);const drugOne=await prep("confirm");
 c=decision(drugOne.after,started+1100,null);await assert.rejects(()=>prep("confirm"),/Drug cooldown/);
 const candy={...xanax,type:"candy",quantity:2,after:{...boost,drug:0,booster:200}};
 c={...initial,decision:{kind:"create",session:{...session,drugRisk:false,actions:[candy,{...candy,at:1,end:1}]}}};
 const candyPlan=await prep();c=decision(candyPlan.after,started+100,null);const candyOne=await prep("confirm");
 assert.equal(JSON.parse(val(candyOne.after,sess)).boosterUntil,started+100+86500000);
 c=decision(candyOne.after,started+1100,0);await assert.rejects(()=>prep("confirm"),/Booster cooldown/);
 c=decision(active);
 assert.equal(val(second.after,spend),val(active,spend));assert.equal(val(second.after,"activity-spend"),val(active,"activity-spend"));
 assert.equal(JSON.parse(second.after.bundle.manifestRaw).entries.find(e=>e.section===sess).ancestors[0],after.find(e=>e.section===sess).revision);
 for(const patch of [{started:started-1},{index:1},{action:train},{at:started-1},{at:now+1e6},{estimatedCost:-1},{estimatedCost:0.5}]){
  c={...decision(active),decision:{...decision(active).decision,...patch}};await assert.rejects(()=>prep("confirm"),/Exact next|time|estimate/);
 }
 c=decision(second.after,started+100,0);await assert.rejects(()=>prep("confirm"),/time/);
 c=decision(second.after,started+10100,5);await assert.rejects(()=>prep("confirm"),/estimate/);
 c=decision(second.after,started+10100,null);const third=await prep("confirm"),s2=JSON.parse(val(third.after,sess));
 assert.equal(s2.index,2);assert.equal(s2.confirmedSpend,100);assert.deepEqual(s2.manualConfirmations,{...s1.manualConfirmations,1:{at:started+10100,estimatedCost:null}});
 assert.deepEqual(s2.completed,{0:started+100,1:started+10100});assert.equal(s2.notBefore,0);
 assert.equal(recovery.validSession({...s2,confirmedSpend:101}),false);
 assert.equal(recovery.validSession({...s2,manualConfirmations:{...s2.manualConfirmations,0:{at:started+99,estimatedCost:100}}}),false);
 assert.equal(recovery.validSession({...s2,manualConfirmations:{0:s2.manualConfirmations[0]}}),false);
 assert.equal(recovery.validSession({...s2,recovered:{0:true}}),false);
 const rc={playerId:id,record:third.after,journalPending:false};
 const retired=await retire.prepare(id,rc,true,()=>rc,yes,options);
 assert.equal(retired.after.generation,5);assert.equal(rows(retired.after,spend).at(-1).cost,900);
 assert.deepEqual(JSON.parse(rows(retired.after,hist)[0].retirement.sessionRaw).manualConfirmations,s2.manualConfirmations);
 assert.equal(val(retired.after,"activity-spend"),val(initial.record,"activity-spend"));
 c={...initial,record:retired.after};await assert.rejects(()=>prep(),/overlaps/);
 // Recreate against a reviewed tombstone with a distinct historical end,
 // without waiting for the wall clock or modifying the real retired record.
 const archived=rows(retired.after,hist)[0];
 const historical={...archived,ended:started+20000};
 const oldRows=rows(retired.after,spend).map(e=>e.started===started?{...e,at:historical.ended}:e);
 const b=retired.after.bundle,records=b.records.map(e=>e.section===hist?{...e,value:JSON.stringify([historical])}:e.section===spend?{...e,value:JSON.stringify(oldRows)}:e);
 const historicalManifest=await r.observe(JSON.parse(b.manifestRaw),{records,omitted:[],deleted:b.markers},id,options);
 const historicalRecord={...retired.after,generation:retired.after.generation+1,bundle:{...b,records,manifestRaw:JSON.stringify(historicalManifest)}};
 c={...initial,record:historicalRecord,decision:{kind:"create",session:{...session,started:started+30000}}};const recreated=await prep();
 assert.ok(recreated.after.bundle.markers.includes(sess));
 assert.equal(JSON.parse(recreated.after.bundle.manifestRaw).entries.find(e=>e.section===sess).ancestors[0],JSON.parse(retired.after.bundle.manifestRaw).entries.find(e=>e.section===sess).revision);
 // Same-day repeat refill: exact prefix, but not two daily confirmations.
 const midnight=Math.floor((started+1100)/86400000)*86400000;
 const refillStart=started+100<midnight?started-2000:started;
 c={...initial,decision:{kind:"create",session:{...session,started:refillStart,drugRisk:false,actions:[refill,{...refill,at:1,end:1}]}}};
 const re=await prep();c=decision(re.after,refillStart+100,null);const one=await prep("confirm");
 c=decision(one.after,refillStart+1100,0);await assert.rejects(()=>prep("confirm"),/Refill already/);
 const invalidRefill=JSON.parse(val(one.after,sess));assert.equal(recovery.validSession({...invalidRefill,refillDay:invalidRefill.refillDay-1}),false);
  // A prior whole-cycle receipt on the same UTC day is also ambiguous.
 const historicalStart=refillStart-3000;
 const overlapDay=Math.floor((historicalStart+100)/86400000)===Math.floor((historicalStart-100)/86400000)?historicalStart:historicalStart-2000;
 const previous={started:overlapDay-200,at:overlapDay-100,cost:20};
 c=await fixture(options,{ledger:[old,previous]});
 c={...c,decision:{kind:"create",session:{...session,started:overlapDay,drugRisk:false,actions:[refill]}}};
 const priorRefillPlan=await prep();c=decision(priorRefillPlan.after,overlapDay+100,0);await assert.rejects(()=>prep("confirm"),/Prior refill/);
 c=await fixture(options,{ledger:[old,{...previous,action:"refill",source:"Observed action estimate"}]});
 c={...c,decision:{kind:"create",session:{...session,started:overlapDay,drugRisk:false,actions:[refill]}}};
 const rollingRefillPlan=await prep();c=decision(rollingRefillPlan.after,overlapDay+100,null);await assert.rejects(()=>prep("confirm"),/Prior refill/);
 // Controlled transaction boundaries and stale reviewed generation.
 c=initial;const fake=fakeDatabase(initial.record),db=await g.open({indexedDB:fake.indexedDB});
 const invoke=mode=>db[mode==="create"?"createTraining":"confirmTrainingAction"](id,copy(c),true,()=>c,guard,options);
 fake.afterPut(()=>{c={...initial,journalPending:true};});await assert.rejects(()=>invoke("create"),/hold/);assert.deepEqual(fake.current,initial.record);
 c=initial;fake.afterPut(null);fake.quota(true);await assert.rejects(()=>invoke("create"),/Quota/);assert.deepEqual(fake.current,initial.record);
 fake.quota(false);assert.equal((await invoke("create")).status,"committed");const saved=fake.current;
 assert.equal((await invoke("create")).status,"stale");assert.deepEqual(fake.current,saved);
 await assert.rejects(()=>db.read(id,yes,options),/authoritative/);
 c=decision(saved);let alive=true;guard=()=>alive;fake.afterPut(()=>{alive=false;});await assert.rejects(()=>invoke("confirm"),/epoch/);assert.deepEqual(fake.current,saved);
 alive=true;fake.afterPut(null);fake.afterCommit(()=>{alive=false;});const committed=await invoke("confirm");
 assert.equal(committed.status,"committed");assert.equal(committed.current,false);assert.equal(committed.index,1);
 alive=true;fake.afterCommit(null);const durable=fake.current;assert.equal((await invoke("confirm")).status,"stale");assert.deepEqual(fake.current,durable);
 assert.deepEqual((await db.readTrainingRetirement(id,yes,options)).record,durable);db.close();
 await observedRun(options);
 await replanRun(options);
 await checkpointRun(options);
 await heldRun(options);
 await schedulerRun(options);
 await changedHeldRun(options);
 await resourceRun(options);
 await historicalResourceRun(options);
 await heldResourceRun(options);
 console.log("PASS reviewed training creation, manual and observed prefix, estimates, stale/held/epoch, timing, retirement lineage and controlled transaction failures.");
}
async function observedRun(options){
 const initial=await fixture(options),s=copy(session);
 // Keep both sample intervals within one UTC day even near midnight.
 const midnight=Math.floor((started+40000)/86400000)*86400000;
 s.started=started<midnight?started-45000:started;
 s.timing.xanaxCD=25200;
 let c={...initial,decision:{kind:"create",session:s}},guard=yes;
 const prep=(mode,review=c)=>t.prepare(id,review,true,()=>c,guard,mode,options);
 const active=(await prep("create")).after;
 const sample=(at,patch={})=>({playerId:id,source:"API",statKey:"strength",sample:{at,barAt:at,cdAt:at+100,statAt:at+200,refillAt:at+300,energy:150,cap:150,happy:5000,maxHappy:5000,drug:0,booster:0,stat:1000,refillUsed:false,...patch}});
 const b=sample(s.started+1000),a=sample(s.started+11000,{energy:400,drug:25200});
 const evidence=(record,kind,e,estimatedCost=null)=>{
  const v=JSON.parse(val(record,sess));
  return {playerId:id,record,journalPending:false,decision:{kind,started:v.started,index:v.index,action:v.actions[v.index],sample:e,...(kind==="observe"?{estimatedCost}:{})}};
 };
 c=evidence(active,"observe",a,100);await assert.rejects(()=>prep("observe"),/baseline required/);
 c=evidence(active,"baseline",{...b,playerId:"456"});await assert.rejects(()=>prep("baseline"),/owner-bound/);
 c=evidence(active,"baseline",{...b,source:"cache"});await assert.rejects(()=>prep("baseline"),/owner-bound/);
 c=evidence(active,"baseline",{...b,sample:{...b.sample,statAt:b.sample.statAt+6000}});await assert.rejects(()=>prep("baseline"),/coherent/);
 c=evidence(active,"baseline",b);const armed=(await prep("baseline")).after,armedSession=JSON.parse(val(armed,sess));
 assert.equal(armed.generation,3);assert.equal(armedSession.index,0);assert.deepEqual(armedSession.observationBaseline,b);
 assert.equal(recovery.validSession(armedSession,Date.now(),"456"),false);
 assert.equal(val(armed,spend),val(active,spend));
 c=evidence(armed,"baseline",b);await assert.rejects(()=>prep("baseline"),/Existing observation baseline/);
 for(const patch of [{energy:200},{drug:0},{stat:1001},{booster:1000},{refillUsed:true}]){
  c=evidence(armed,"observe",{...a,sample:{...a.sample,...patch}},100);await assert.rejects(()=>prep("observe"),/does not uniquely support/);
 }
 c=evidence(armed,"observe",b,100);await assert.rejects(()=>prep("observe"),/does not uniquely support/);
 c=evidence(armed,"observe",a,-1);await assert.rejects(()=>prep("observe"),/estimate/);
 c=evidence(armed,"observe",a,100);const reviewed=copy(c),observed=(await prep("observe")).after,os=JSON.parse(val(observed,sess));
 assert.equal(observed.generation,4);assert.equal(os.index,1);assert.deepEqual(os.completed,{0:null});assert.deepEqual(os.recovered,{0:true});
 assert.deepEqual(os.observedConfirmations,{0:{baseline:b,after:a,estimatedCost:100}});assert.deepEqual(os.manualConfirmations,{});
 assert.equal(os.lastConfirmed,a.sample.refillAt);assert.equal(os.confirmedSpend,100);assert.equal(os.observationBaseline,undefined);
 assert.equal(os.drugUntil,a.sample.cdAt+a.sample.drug*1000);assert.deepEqual(os.actions,s.actions);
 assert.equal(val(observed,"activity-spend"),val(active,"activity-spend"));assert.equal(val(observed,spend),val(active,spend));
 assert.equal(recovery.validSession({...os,completed:{0:a.sample.at}}),false);
 assert.equal(recovery.validSession({...os,recovered:{} }),false);
 assert.equal(recovery.validSession({...os,manualConfirmations:{0:{at:a.sample.at,estimatedCost:100}}}),false);
 assert.equal(recovery.validSession({...os,lastConfirmed:a.sample.at}),false);
 const tampered=copy(os);tampered.observedConfirmations[0].after.sample.energy=151;assert.equal(recovery.validSession(tampered),false);
 c=evidence(observed,"baseline",a);await assert.rejects(()=>prep("baseline"),/schedule/);
 c=decision(observed,os.notBefore,0);const manual=(await prep("confirm")).after,ms=JSON.parse(val(manual,sess));
 assert.deepEqual(ms.observedConfirmations,os.observedConfirmations);assert.deepEqual(ms.manualConfirmations,{1:{at:os.notBefore,estimatedCost:0}});
 assert.deepEqual(ms.completed,{0:null,1:os.notBefore});assert.equal(ms.confirmedSpend,100);
 const rc={playerId:id,record:manual,journalPending:false};
 const retired=(await retire.prepare(id,rc,true,()=>rc,yes,options)).after;
 assert.equal(rows(retired,spend).at(-1).cost,900);assert.deepEqual(JSON.parse(rows(retired,hist)[0].retirement.sessionRaw).observedConfirmations,os.observedConfirmations);
 assert.equal(rows(retired,hist)[0].completed[0],null);
 // Fixed quantity evidence must distinguish adjacent batches; no external
 // happiness inference or ambiguous variable-candy quantity.
 const candy={...xanax,type:"candy",quantity:2,after:{...boost,happy:5200}};
 const before=sample(s.started+1000),after=sample(s.started+11000,{happy:5200,booster:3600});
 assert.equal(recovery.observedMatch(candy,before,after,{...s.timing,candyCD:1800},10),true);
 assert.equal(recovery.observedMatch(candy,before,after,{...s.timing,candyCD:100},10),false);
 assert.equal(recovery.observedMatch({...candy,reason:"Manual Max Candy; quantity unverified"},before,after,{...s.timing,candyCD:1800},10),false);
 assert.equal(recovery.observedMatch({...candy,type:"externalHappy"},before,after,s.timing,10),false);
 // A manual confirmation cannot predate a persisted baseline.
 c=decision(armed,b.sample.at,0);await assert.rejects(()=>prep("confirm"),/time/);
 c=decision(armed,b.sample.refillAt+1,0);const manualFallback=(await prep("confirm")).after;
 const fallback=JSON.parse(val(manualFallback,sess));
 assert.equal(fallback.observationBaseline,undefined);
 assert.deepEqual(fallback.manualConfirmations[0].baseline,b);
 assert.equal(recovery.validSession(fallback,Date.now(),"456"),false);
 assert.equal(recovery.validSession({...os,observedConfirmations:null}),false);
 assert.equal(recovery.validSession({...os,recovered:null}),false);
 const trainBaseline=sample(s.started+15000,{energy:400,drug:25200});
 const trainAfter=sample(s.started+25000,{energy:390,drug:25190,stat:1010,happy:4995});
 c=decision(active,s.started+100,100);const manualFirst=(await prep("confirm")).after;
 c=evidence(manualFirst,"baseline",trainBaseline);const trainArmed=(await prep("baseline")).after;
 c=evidence(trainArmed,"observe",trainAfter,0);const trainConfirmed=(await prep("observe")).after;
 const mixed=JSON.parse(val(trainConfirmed,sess));
 assert.deepEqual(mixed.completed,{0:s.started+100,1:null});
 assert.deepEqual(mixed.manualConfirmations,{0:{at:s.started+100,estimatedCost:100}});
 assert.deepEqual(mixed.observedConfirmations[1].baseline,trainBaseline);
 assert.equal(mixed.confirmedSpend,100);
 c=evidence(trainArmed,"observe",{...trainAfter,sample:{...trainAfter.sample,energy:395}},0);await assert.rejects(()=>prep("observe"),/does not uniquely support/);
 const refillBefore=sample(s.started+1000,{energy:20});
 const refillAfter=sample(s.started+11000,{energy:150,refillUsed:true});
 c={...initial,decision:{kind:"create",session:{...s,drugRisk:false,actions:[refill,{...refill,at:1,end:1}]}}};
 const refillActive=(await prep("create")).after;
 c=evidence(refillActive,"baseline",refillBefore);const refillArmed=(await prep("baseline")).after;
 c=evidence(refillArmed,"observe",refillAfter,null);const refillObserved=(await prep("observe")).after;
 const rs=JSON.parse(val(refillObserved,sess));
 assert.equal(rs.refillDay,Math.floor(refillAfter.sample.at/86400000));assert.equal(rs.completed[0],null);
 c=decision(refillObserved,rs.notBefore,0);await assert.rejects(()=>prep("confirm"),/Refill already/);
 const againBefore=sample(s.started+20000,{energy:20,refillUsed:false}),againAfter=sample(s.started+30000,{energy:150,refillUsed:true});
 c=evidence(refillObserved,"baseline",againBefore);const againArmed=(await prep("baseline")).after;
 c=evidence(againArmed,"observe",againAfter,0);await assert.rejects(()=>prep("observe"),/Refill already/);
 const boundary=Math.floor(s.started/86400000)*86400000;
 const dayBefore=sample(boundary-1000,{energy:20}),dayAfter=sample(boundary+1000,{energy:150,refillUsed:true});
 assert.equal(recovery.observedMatch(refill,dayBefore,dayAfter,s.timing,10),false);
 const longAfter=sample(s.started+190000,{energy:400,drug:25200});
 assert.equal(recovery.observedMatch(xanax,b,longAfter,s.timing,10),false);
 // Controlled atomic observation CAS; no synthetic browser claim.
 const fake=fakeDatabase(armed),db=await g.open({indexedDB:fake.indexedDB});
 c=reviewed;const invoke=()=>db.confirmObservedTrainingAction(id,copy(c),true,()=>c,guard,options);
 fake.afterPut(()=>{c={...reviewed,journalPending:true}});await assert.rejects(()=>invoke(),/hold/);assert.deepEqual(fake.current,armed);
 c=reviewed;fake.afterPut(null);fake.quota(true);await assert.rejects(()=>invoke(),/Quota/);assert.deepEqual(fake.current,armed);
 fake.quota(false);assert.equal((await invoke()).status,"committed");const durable=fake.current;
 assert.equal((await invoke()).status,"stale");assert.deepEqual(fake.current,durable);
 assert.equal(JSON.parse(val(durable,sess)).completed[0],null);db.close();
}
async function replanRun(options){
 const initial=await fixture(options),s=copy(session);
 const midnight=Math.floor((started+40000)/86400000)*86400000;
 s.started=started<midnight?started-45000:started;
 let c={...initial,decision:{kind:"create",session:s}},guard=yes;
 const prep=(mode,review=c,approved=true)=>t.prepare(id,review,approved,()=>c,guard,mode,options);
 const active=(await prep("create")).after;
 c=decision(active,s.started+100,100);const confirmed=(await prep("confirm")).after;
 const before=JSON.parse(val(confirmed,sess));
 const stamp=s.started+12000,baseline={playerId:id,source:"API",statKey:"strength",sample:{at:stamp,barAt:stamp,cdAt:stamp+100,statAt:stamp+200,refillAt:stamp+300,energy:400,cap:150,happy:5000,maxHappy:5000,drug:988,booster:0,stat:1000,refillUsed:false}};
 c={playerId:id,record:confirmed,journalPending:false,decision:{kind:"baseline",started:s.started,index:1,action:s.actions[1],sample:baseline}};
 const armed=(await prep("baseline")).after;
 const changedTrain={...train,at:30,end:30,energy:20,after:{...train.after,energy:380,stat:1020}};
 const reviewed={playerId:id,record:armed,journalPending:false,decision:{kind:"replan",started:s.started,index:1,at:s.started+20000,reason:"Reviewed Energy change",attestedNoAdditionalActions:true,remaining:[changedTrain],deadline:null,cycleSpend:500}};
 c=reviewed;const next=(await prep("replan")).after,out=JSON.parse(val(next,sess));
 assert.equal(next.generation,armed.generation+1);assert.equal(out.started,s.started);assert.equal(out.index,1);
 assert.deepEqual(out.actions,[s.actions[0],changedTrain]);assert.deepEqual(out.completed,before.completed);
 assert.deepEqual(out.manualConfirmations,before.manualConfirmations);assert.equal(out.confirmedSpend,100);
 assert.equal(out.cycleSpend,900);assert.equal(out.notBefore,s.started+30000);
 assert.equal(out.observationBaseline,undefined);assert.deepEqual(out.planChanges[0].baseline,baseline);
 assert.deepEqual(out.planChanges[0].before.remaining,[s.actions[1]]);
 assert.deepEqual(out.planChanges[0].after.remaining,[changedTrain]);assert.deepEqual(out.periods,recovery.unknownPeriods());
 assert.equal(out.drugUntil,before.drugUntil);assert.equal(val(next,spend),val(armed,spend));
 assert.equal(val(next,"activity-spend"),val(armed,"activity-spend"));assert.equal(next.bundle.lineageRaw,armed.bundle.lineageRaw);
 assert.equal(recovery.validSession(out,Date.now(),"456"),false);
 for(const patch of [{attestedNoAdditionalActions:false},{index:0},{started:s.started-1},{at:stamp},{reason:""},{remaining:[]},{cycleSpend:-1},{deadline:s.started+100}]){
  c={...reviewed,decision:{...reviewed.decision,...patch}};await assert.rejects(()=>prep("replan"),/review|deadline|estimate|evidence/i);
 }
 c=reviewed;await assert.rejects(()=>prep("replan",reviewed,false),/review/);
 c={...reviewed,journalPending:true};await assert.rejects(()=>prep("replan"),/hold/);
 c=reviewed;guard=()=>false;await assert.rejects(()=>prep("replan"),/epoch/);guard=yes;
 // Cannot confirm a removed action or backdate to before replan.
 c=decision(next,s.started+30000,0);c.decision.action=s.actions[1];await assert.rejects(()=>prep("confirm"),/Exact next/);
 c=decision(next,s.started+20000,0);await assert.rejects(()=>prep("confirm"),/time/);
 const tamper=copy(out);tamper.planChanges[0].after.remaining[0].energy=10;assert.equal(recovery.validSession(tamper),false);
 const bad=copy(out);bad.planChanges[0].index=0;assert.equal(recovery.validSession(bad),false);
 const changedAgain={...changedTrain,at:35,end:35};
 c={...reviewed,record:next,decision:{...reviewed.decision,at:s.started+25000,remaining:[changedAgain],deadline:Date.now()+60000,cycleSpend:1100}};
 const second=(await prep("replan")).after,secondSession=JSON.parse(val(second,sess));
 assert.equal(secondSession.cycleSpend,1100);assert.equal(secondSession.planChanges.length,2);
 assert.deepEqual(secondSession.planChanges[1].before.remaining,[changedTrain]);assert.deepEqual(secondSession.planChanges[0],out.planChanges[0]);
 c={...c,record:second,decision:{...c.decision,at:s.started+26000,deadline:null}};await assert.rejects(()=>prep("replan"),/deadline/);
 const secondReview={...reviewed,record:second,decision:{...reviewed.decision,at:s.started+26000,remaining:[changedAgain],deadline:secondSession.deadline,cycleSpend:1100}};
 c=secondReview;await assert.rejects(()=>prep("replan"),/No reviewed/);
 // Explicit baseline-only release: keep the original action, no confirmation.
 c={...reviewed,decision:{...reviewed.decision,remaining:[s.actions[1]],cycleSpend:null}};
 const released=(await prep("replan")).after,release=JSON.parse(val(released,sess));
 assert.deepEqual(release.actions,s.actions);assert.equal(release.index,1);assert.deepEqual(release.planChanges[0].baseline,baseline);
 assert.equal(release.observationBaseline,undefined);assert.equal(release.cycleSpend,900);
 // The released sample must not become evidence for the new review.
 c={playerId:id,record:released,journalPending:false,decision:{kind:"baseline",started:s.started,index:1,action:s.actions[1],sample:baseline}};
 await assert.rejects(()=>prep("baseline"),/schedule/);
 // Reject a malformed plan, removed prefix, and a later nominal plan that
 // would overrun the deadline when rebased on the retained wait.
 c={...reviewed,decision:{...reviewed.decision,remaining:[{...changedTrain,at:0,end:0}]}};
 // Equal first-action offsets are structurally legal only when no prefix
 // overlap exists; use a malformed duration to exercise validation.
 c={...c,decision:{...c.decision,remaining:[{...changedTrain,end:1}]}};
 await assert.rejects(()=>prep("replan"),/Invalid reviewed/);
 c={...reviewed,decision:{...reviewed.decision,remaining:[{...changedTrain,at:30,end:600}],deadline:Date.now()+30000}};
 await assert.rejects(()=>prep("replan"),/deadline/);
 const altered=copy(secondSession);altered.planChanges[1].before.notBefore--;
 assert.equal(recovery.validSession(altered),false);
 c=decision(second,s.started+35000,0);const complete=(await prep("confirm")).after;
 const final=JSON.parse(val(complete,sess));assert.equal(final.index,2);assert.deepEqual(final.planChanges,secondSession.planChanges);
 const rc={playerId:id,record:complete,journalPending:false};
 const retired=(await retire.prepare(id,rc,true,()=>rc,yes,options)).after;
 assert.equal(rows(retired,spend).at(-1).cost,1100);assert.deepEqual(JSON.parse(rows(retired,hist)[0].retirement.sessionRaw).planChanges,final.planChanges);
 // CAS: abort on hold, quota, epoch; stale old replan cannot rewrite.
 const fake=fakeDatabase(armed),db=await g.open({indexedDB:fake.indexedDB});
 c=reviewed;const invoke=()=>db.replanTraining(id,copy(c),true,()=>c,guard,options);
 fake.afterPut(()=>{c={...reviewed,journalPending:true}});await assert.rejects(()=>invoke(),/hold/);assert.deepEqual(fake.current,armed);
 c=reviewed;fake.afterPut(null);fake.quota(true);await assert.rejects(()=>invoke(),/Quota/);assert.deepEqual(fake.current,armed);
 fake.quota(false);assert.equal((await invoke()).status,"committed");const durable=fake.current;
 assert.equal((await invoke()).status,"stale");assert.deepEqual(fake.current,durable);
 assert.deepEqual(JSON.parse(val(durable,sess)).planChanges,out.planChanges);db.close();
}
async function checkpointRun(options){
 const initial=await fixture(options),s=copy(session);
 const midnight=Math.floor((started+50000)/86400000)*86400000;
 s.started=started<midnight?started-50000:started;
 const secondTrain={...train,at:20,end:20,before:{...train.after},after:{...train.after,energy:380,stat:1020}};
 const thirdTrain={...secondTrain,at:30,end:30,before:{...secondTrain.after},after:{...secondTrain.after,energy:370,stat:1030}};
 s.actions=[xanax,train,secondTrain,thirdTrain];
 let c={...initial,decision:{kind:"create",session:s}},guard=yes;
 const prep=(mode,review=c,approved=true)=>t.prepare(id,review,approved,()=>c,guard,mode,options);
 const active=(await prep("create")).after;
 c=decision(active,s.started+100,100);const first=(await prep("confirm")).after;
 const sample=(at,patch={})=>({playerId:id,source:"API",statKey:"strength",sample:{at,barAt:at,cdAt:at+100,statAt:at+200,refillAt:at+300,energy:400,cap:150,happy:5000,maxHappy:5000,drug:988,booster:0,stat:1000,refillUsed:false,...patch}});
 const before=sample(s.started+12000),after=sample(s.started+32000,{energy:380,stat:1020,drug:968,happy:4990});
 c={playerId:id,record:first,journalPending:false,decision:{kind:"baseline",started:s.started,index:1,action:s.actions[1],sample:before}};
 const armed=(await prep("baseline")).after;
 const review={playerId:id,record:armed,journalPending:false,decision:{kind:"recover",started:s.started,index:1,through:3,at:s.started+33000,reason:"Reviewed historical gym prefix",attestedPrefix:true,attestedNoOtherActions:true,sample:after}};
 c=review;const recovered=(await prep("recover")).after,out=JSON.parse(val(recovered,sess));
 assert.equal(recovered.generation,armed.generation+1);assert.equal(out.index,3);
 assert.deepEqual(out.completed,{0:s.started+100,1:null,2:null});assert.deepEqual(out.recovered,{1:true,2:true});
 assert.deepEqual(out.manualConfirmations,{0:{at:s.started+100,estimatedCost:100}});assert.equal(out.confirmedSpend,100);
 assert.deepEqual(out.actions,s.actions);assert.equal(out.lastConfirmed,review.decision.at);assert.equal(out.observationBaseline,undefined);
 assert.equal(out.checkpointConfirmations.length,1);assert.equal(out.checkpointConfirmations[0].actualQuantities,null);
 assert.equal(out.checkpointConfirmations[0].estimatedCost,null);assert.deepEqual(out.checkpointConfirmations[0].baseline,before);
 assert.deepEqual(out.checkpointConfirmations[0].after,after);assert.equal(val(recovered,spend),val(armed,spend));
 assert.equal(val(recovered,"activity-spend"),val(armed,"activity-spend"));
 assert.equal(out.drugUntil,Math.max(JSON.parse(val(armed,sess)).drugUntil,after.sample.cdAt+after.sample.drug*1000));
 assert.equal(recovery.validSession(out,Date.now(),"456"),false);
 for(const patch of [{attestedPrefix:false},{attestedNoOtherActions:false},{through:2},{through:4},{at:before.sample.at},{reason:""},{sample:{...after,source:"cache"}},{sample:{...after,sample:{...after.sample,refillUsed:true}}},{sample:{...after,sample:{...after.sample,stat:1001}}}]){
  c={...review,decision:{...review.decision,...patch}};await assert.rejects(()=>prep("recover"),/review|checkpoint|coherent|evidence/i);
 }
 c={...review,record:first};await assert.rejects(()=>prep("recover"),/baseline required/);
 c=review;await assert.rejects(()=>prep("recover",review,false),/review/);
 c={...review,journalPending:true};await assert.rejects(()=>prep("recover"),/hold/);
 c=review;guard=()=>false;await assert.rejects(()=>prep("recover"),/epoch/);guard=yes;
 for(const mutate of [x=>x.completed[1]=after.sample.at,x=>x.checkpointConfirmations[0].estimatedCost=100,x=>x.checkpointConfirmations[0].actualQuantities=[1,1],x=>x.checkpointConfirmations[0].through=2,x=>x.checkpointConfirmations[0].after.sample.stat=1000,x=>x.manualConfirmations[1]={at:after.sample.at,estimatedCost:0}]){
  const v=copy(out);mutate(v);assert.equal(recovery.validSession(v),false);
 }
 // A later suffix replan must retain historical candidate scope and evidence.
 const replacement={...thirdTrain,at:45,end:45,after:{...thirdTrain.after,stat:1040,energy:350},energy:30};
 c={playerId:id,record:recovered,journalPending:false,decision:{kind:"replan",started:s.started,index:3,at:s.started+44000,reason:"Reviewed remaining gym plan",attestedNoAdditionalActions:true,remaining:[replacement],deadline:null,cycleSpend:null}};
 const replanned=(await prep("replan")).after,rs=JSON.parse(val(replanned,sess));
 assert.deepEqual(rs.checkpointConfirmations,out.checkpointConfirmations);assert.equal(rs.notBefore,s.started+45000);
 c=decision(replanned,s.started+45000,0);const complete=(await prep("confirm")).after;
 const final=JSON.parse(val(complete,sess));assert.deepEqual(final.completed,{0:s.started+100,1:null,2:null,3:s.started+45000});
 assert.deepEqual(final.checkpointConfirmations,out.checkpointConfirmations);
 const rc={playerId:id,record:complete,journalPending:false};
 const retired=(await retire.prepare(id,rc,true,()=>rc,yes,options)).after;
 assert.equal(rows(retired,spend).at(-1).cost,900);
 assert.deepEqual(JSON.parse(rows(retired,hist)[0].retirement.sessionRaw).checkpointConfirmations,out.checkpointConfirmations);
 const near={...secondTrain,after:{...secondTrain.after,stat:1011}},ambiguous={...after,sample:{...after.sample,stat:1010,energy:390}};
 assert.equal(recovery.checkpointMatch([train,near],0,before,ambiguous,10),null);
 assert.equal(recovery.checkpointMatch([xanax,train],0,before,after,10),null);
 // Deterministic long-gap match in a single UTC day (pure evidence test).
 const noon=Math.floor(s.started/86400000)*86400000+43200000,b=sample(noon);
 const long=sample(noon+360000,{energy:380,stat:1020,drug:628,happy:4990});
 assert.equal(recovery.checkpointMatch(s.actions,1,b,long,10),3);
 const tooLong=sample(noon+7*3600000,{energy:380,stat:1020,drug:0,happy:4990});
 assert.equal(recovery.checkpointMatch(s.actions,1,b,tooLong,10),null);
 const fake=fakeDatabase(armed),db=await g.open({indexedDB:fake.indexedDB});
 c=review;const invoke=()=>db.recoverTrainingCheckpoint(id,copy(c),true,()=>c,guard,options);
 fake.afterPut(()=>{c={...review,journalPending:true}});await assert.rejects(()=>invoke(),/hold/);assert.deepEqual(fake.current,armed);
 c=review;fake.afterPut(null);fake.quota(true);await assert.rejects(()=>invoke(),/Quota/);assert.deepEqual(fake.current,armed);
 fake.quota(false);assert.equal((await invoke()).status,"committed");const durable=fake.current;
 assert.equal((await invoke()).status,"stale");assert.deepEqual(fake.current,durable);
 assert.deepEqual(JSON.parse(val(durable,sess)).checkpointConfirmations,out.checkpointConfirmations);db.close();
}
async function heldRun(options){
 const initial=await fixture(options),s=copy(session);
 const midnight=Math.floor((started+55000)/86400000)*86400000;
 s.started=started<midnight?started-55000:started;
 const asHeld=async(record,stored,stageAt=s.started+2000)=>{
  const records=record.bundle.records.filter(e=>e.section!==sess);
  records.push({section:sess,value:JSON.stringify(stored)});records.sort((a,b)=>a.section.localeCompare(b.section));
  const manifest=await r.observe(JSON.parse(record.bundle.manifestRaw),{records,omitted:[],deleted:record.bundle.markers},id,options);
  return {...record,bundle:{...record.bundle,records,manifestRaw:JSON.stringify(manifest)},
    trainingState:{kind:"held",stageRaw:recovery.stageValue(id,stored,stageAt-1000,stageAt)}};
 };
 const held=await asHeld(initial.record,s);
 const sample=(at,patch={})=>({playerId:id,source:"API",statKey:"strength",sample:{at,barAt:at,cdAt:at+100,statAt:at+200,refillAt:at+300,energy:150,cap:150,happy:5000,maxHappy:5000,drug:0,booster:0,stat:1000,refillUsed:false,...patch}});
 const decisionFor=(record,stored,at,obs)=>({playerId:id,record,journalPending:false,decision:{kind:"resume",started:stored.started,index:stored.index,at,reason:"Reviewed restored plan",attestedNoAdditionalActions:true,sample:obs}});
 const review=decisionFor(held,s,s.started+10000,sample(s.started+9000));
 let c=review,guard=yes;
 const prep=(mode,reviewed=c,approved=true)=>t.prepare(id,reviewed,approved,()=>c,guard,mode,options);
 const released=(await prep("resume")).after,out=JSON.parse(val(released,sess));
 assert.equal(released.generation,held.generation+1);
 assert.deepEqual(released.trainingState,{kind:"active",stageRaw:null});
 assert.deepEqual(out.actions,s.actions);assert.deepEqual(out.manualConfirmations,{});assert.equal(out.index,0);
 assert.equal(out.heldRecovery.stageRaw,held.trainingState.stageRaw);
 assert.deepEqual(out.heldRecovery.sample,review.decision.sample);assert.equal(out.heldRecovery.at,review.decision.at);
 assert.equal(out.confirmedSpend,0);assert.equal(out.cycleSpend,s.cycleSpend);assert.equal(out.notBefore,s.notBefore);
 assert.equal(out.drugUntil,review.decision.sample.sample.cdAt);assert.equal(out.boosterUntil,out.drugUntil);
 for(const row of held.bundle.records.filter(e=>e.section!==sess))assert.equal(val(released,row.section),row.value);
 assert.equal(released.bundle.lineageRaw,held.bundle.lineageRaw);
 assert.equal(recovery.validSession(out,Date.now(),"456"),false);
 for(const patch of [{attestedNoAdditionalActions:false},{index:1},{started:s.started+1},{at:s.started+1000},{reason:""},
  {sample:{...review.decision.sample,playerId:"456"}},{sample:sample(s.started+1000)},{sample:sample(s.started+9000,{energy:149})},
  {sample:sample(s.started+9000,{drug:1})},{sample:sample(s.started+9000,{stat:1001})},{sample:sample(s.started+9000,{refillUsed:true})}]){
  c={...review,decision:{...review.decision,...patch}};await assert.rejects(()=>prep("resume"),/review|remaining state|coherent|schedule/i);
 }
 c=review;await assert.rejects(()=>prep("resume",review,false),/review/);
 c={...review,journalPending:true};await assert.rejects(()=>prep("resume"),/hold/);
 c=review;guard=()=>false;await assert.rejects(()=>prep("resume"),/epoch/);guard=yes;
 c={...review,record:released};await assert.rejects(()=>prep("resume"),/held training/);
 c=decision(held,s.started+12000,100);await assert.rejects(()=>prep("confirm"),/Held training/);
 for(const mutate of [v=>v.heldRecovery.stageRaw="{}",v=>v.heldRecovery.sample.sample.energy=149,v=>v.heldRecovery.attestedNoAdditionalActions=false,v=>v.actions[0].quantity=2,v=>v.drugUntil=0]){
  const v=copy(out);mutate(v);assert.equal(recovery.validSession(v),false);
 }
 c=decision(released,review.decision.at,100);await assert.rejects(()=>prep("confirm"),/time/);
 c=decision(released,s.started+12000,100);const progressed=(await prep("confirm")).after,ps=JSON.parse(val(progressed,sess));
 assert.deepEqual(ps.heldRecovery,out.heldRecovery);assert.equal(ps.index,1);assert.equal(ps.confirmedSpend,100);
 const next={...train,at:35,end:35};
 c={playerId:id,record:progressed,journalPending:false,decision:{kind:"replan",started:s.started,index:1,at:s.started+26000,reason:"Reviewed remaining plan",attestedNoAdditionalActions:true,remaining:[next],deadline:null,cycleSpend:1000}};
 const replanned=(await prep("replan")).after,rs=JSON.parse(val(replanned,sess));
 assert.deepEqual(rs.heldRecovery,out.heldRecovery);assert.equal(rs.cycleSpend,1000);
 c=decision(replanned,s.started+35000,0);const complete=(await prep("confirm")).after;
 const rc={playerId:id,record:complete,journalPending:false};
 const retired=(await retire.prepare(id,rc,true,()=>rc,yes,options)).after;
 assert.equal(rows(retired,spend).at(-1).cost,1000);
 assert.deepEqual(JSON.parse(rows(retired,hist)[0].retirement.sessionRaw).heldRecovery,out.heldRecovery);
 // Typed progressed session may be resumed without upgrading legacy
 // provenance; all prior exact confirmations must remain unchanged.
 c={...initial,decision:{kind:"create",session:s}};const active=(await prep("create")).after;
 c=decision(active,s.started+100,100);const first=(await prep("confirm")).after,typed=JSON.parse(val(first,sess));
 const typedHeld=await asHeld(first,typed,s.started+2000);
 const typedReview=decisionFor(typedHeld,typed,s.started+20000,sample(s.started+19000,{energy:400,drug:1000}));
 c=typedReview;const typedReleased=(await prep("resume")).after,ts=JSON.parse(val(typedReleased,sess));
 assert.deepEqual(ts.manualConfirmations,typed.manualConfirmations);assert.deepEqual(ts.completed,typed.completed);
 assert.equal(ts.confirmedSpend,100);assert.equal(ts.index,1);
 const legacy={...typed};delete legacy.manualConfirmations;
 const legacyHeld=await asHeld(first,legacy,s.started+2000);
 c=decisionFor(legacyHeld,legacy,s.started+20000,typedReview.decision.sample);await assert.rejects(()=>prep("resume"),/Legacy confirmed progress/);
 const nestedHeld=await asHeld(typedReleased,ts,s.started+24000);
 c=decisionFor(nestedHeld,ts,s.started+30000,sample(s.started+29000,{energy:400,drug:1000}));
 await assert.rejects(()=>prep("resume"),/Previously released/);
 const armed={...typed,observationBaseline:sample(s.started+12000,{energy:400,drug:1000})};
 const armedHeld=await asHeld(first,armed,s.started+15000);
 c=decisionFor(armedHeld,armed,s.started+20000,typedReview.decision.sample);
 await assert.rejects(()=>prep("resume"),/Unresolved held evidence/);
 const overlap=await fixture(options,{ledger:[{started:s.started-1,at:s.started+1,cost:50}]});
 const overlapping=await asHeld(overlap.record,s);c=decisionFor(overlapping,s,review.decision.at,review.decision.sample);
 await assert.rejects(()=>prep("resume"),/overlaps/);
 const fake=fakeDatabase(held),db=await g.open({indexedDB:fake.indexedDB});
 c=review;const invoke=()=>db.resumeHeldTraining(id,copy(c),true,()=>c,guard,options);
 fake.afterPut(()=>{c={...review,journalPending:true}});await assert.rejects(()=>invoke(),/hold/);assert.deepEqual(fake.current,held);
 c=review;fake.afterPut(null);fake.quota(true);await assert.rejects(()=>invoke(),/Quota/);assert.deepEqual(fake.current,held);
 fake.quota(false);assert.equal((await invoke()).status,"committed");const durable=fake.current;
 assert.equal((await invoke()).status,"stale");assert.deepEqual(fake.current,durable);
 assert.equal(JSON.parse(val(durable,sess)).heldRecovery.stageRaw,held.trainingState.stageRaw);db.close();
}
async function schedulerRun(options){
 const initial=await fixture(options),s=copy(session);
 // Avoid midnight for these synthetic 60-second observations.
 const midnight=Math.floor((started+55000)/86400000)*86400000;
 s.started=started<midnight?started-55000:started;
 const second={...train,at:30,end:30,before:{...train.after},after:{...train.after,energy:380,stat:1020}};
 s.actions=[xanax,train,second];
 const base=s.started;
 let c={...initial,decision:{kind:"create",session:s}},guard=yes;
 const prep=(mode,review=c,approved=true)=>t.prepare(id,review,approved,()=>c,guard,mode,options);
 const active=(await prep("create")).after;
 c=decision(active,base+100,100);const first=(await prep("confirm")).after;
 const withSections=async(record,sections,markers=record.bundle.markers)=>{
   const records=[...record.bundle.records.filter(e=>!Object.hasOwn(sections,e.section)),...Object.entries(sections).filter(([k,v])=>v!==null).map(([section,value])=>({section,value}))].sort((a,b)=>a.section.localeCompare(b.section));
   const manifest=await r.observe(JSON.parse(record.bundle.manifestRaw),{records,omitted:[],deleted:markers},id,options);
   // Synthetic fixture initialization: recalculate lineage for exact
   // reviewed calendar state, not a production calendar write.
   const lineage=await l.initialize({records,omitted:[],manifest},id,options);
   return {...record,bundle:{...record.bundle,records,markers,manifestRaw:JSON.stringify(manifest),lineageRaw:JSON.stringify(lineage)}};
 };
 const calendar=[{id:"trip",kind:"travel",title:"Reserved travel",start:Date.now()+600000,end:Date.now()+660000,blocking:true,source:"manual"}];
 const warSettings={mode:"scheduled",adjustment:60,lead:120};
 const before=await withSections(first,{"calendar-events":JSON.stringify(calendar),"war-settings":JSON.stringify(warSettings)});
 const sample=(at,patch={})=>({playerId:id,source:"API",statKey:"strength",sample:{at,barAt:at,cdAt:at+100,statAt:at+200,refillAt:at+300,energy:400,cap:150,happy:5000,maxHappy:5000,drug:1000,booster:0,stat:1000,refillUsed:false,...patch}});
 const policy=(at,patch={})=>({playerId:id,source:"API",sources:Object.fromEntries(["profile","travel","races","factionWars","gym","education","icons"].map(k=>[k,at])),homeReady:true,racingIdle:true,war:null,reservations:[],...patch});
 const review={playerId:id,record:before,journalPending:false,decision:{kind:"schedule",started:base,index:1,at:base+15000,reason:"Reviewed current calendar and gym plan",attestedNoAdditionalActions:true,remaining:[train,second],cycleSpend:900,sample:sample(base+14000),policy:policy(base+14000)}};
 c=review;const planned=(await prep("schedule")).after,out=JSON.parse(val(planned,sess));
 assert.equal(planned.generation,before.generation+1);assert.equal(out.index,1);
 assert.deepEqual(out.actions,s.actions);assert.equal(out.deadline,calendar[0].start);
 assert.equal(out.notBefore,review.decision.at+1);assert.equal(out.confirmedSpend,100);
 assert.equal(out.planChanges[0].scheduler.calendarRaw,JSON.stringify(calendar));
 assert.equal(out.planChanges[0].scheduler.warSettingsRaw,JSON.stringify(warSettings));
 assert.deepEqual(out.planChanges[0].scheduler.policy,review.decision.policy);
 assert.deepEqual(out.planChanges[0].scheduler.sample,review.decision.sample);
 assert.equal(val(planned,spend),val(before,spend));assert.equal(val(planned,"activity-spend"),val(before,"activity-spend"));
 assert.equal(planned.bundle.lineageRaw,before.bundle.lineageRaw);assert.equal(recovery.schedulerBound(out),true);
 assert.equal(recovery.validSession(out,Date.now(),"456"),false);
 const d=review.decision,pol=d.policy,obs=d.sample;
 for(const patch of [
  {attestedNoAdditionalActions:false},{index:0},{reason:""},
  {policy:{...pol,homeReady:false}},{policy:{...pol,racingIdle:false}},
  {policy:{...pol,playerId:"456"}},{policy:{...pol,source:"cache"}},
  {policy:{...pol,sources:{...pol.sources,races:d.at-120001}}},
  {policy:{...pol,war:{start:Date.now()+3600000,end:null}}},
  {policy:{...pol,reservations:[{id:"active",kind:"racing",start:base,end:Date.now()+3600000}]}},
  {sample:{...obs,sample:{...obs.sample,energy:399}}},
  {sample:{...obs,sample:{...obs.sample,refillUsed:true}}},
  {remaining:[xanax,train]},{remaining:[train,{...second,energy:400,before:{...second.before,energy:400},after:{...second.after,energy:0}}]},
  {remaining:[train,{...second,at:700,end:700}]}
 ]){
   c={...review,decision:{...d,...patch}};await assert.rejects(()=>prep("schedule"),/review|scheduler|training|state|Energy|deadline|remaining/i);
 }
 c=review;await assert.rejects(()=>prep("schedule",review,false),/review/);
 c={...review,journalPending:true};await assert.rejects(()=>prep("schedule"),/hold/);
 c=review;guard=()=>false;await assert.rejects(()=>prep("schedule"),/epoch/);guard=yes;
 const deleted=await withSections(before,{"calendar-events":null},["calendar-events"]);
 c={...review,record:deleted};await assert.rejects(()=>prep("schedule"),/Deleted scheduler|deleted protected section/i);
 const upcoming=Date.now()+48*3600000,warCutoff=upcoming-(120+4*480)*60000;
 const warRecord=await withSections(first,{"calendar-events":"[]","war-settings":JSON.stringify(warSettings)});
 c={...review,record:warRecord,decision:{...d,policy:{...pol,war:{start:upcoming,end:null}}}};
 const warPlan=JSON.parse(val((await prep("schedule")).after,sess));assert.equal(warPlan.deadline,warCutoff);
 const racingStart=Date.now()+300000;
 c={...review,decision:{...d,policy:{...pol,reservations:[{id:"race",kind:"racing",start:racingStart,end:racingStart+60000}]}}};
 const racePlan=JSON.parse(val((await prep("schedule")).after,sess));assert.equal(racePlan.deadline,racingStart);
 for(const mutate of [v=>v.planChanges[0].scheduler.policy.homeReady=false,v=>v.planChanges[0].scheduler.sample.sample.energy=399,
  v=>v.planChanges[0].scheduler.calendarRaw="[]",v=>v.planChanges[0].scheduler.policy.sources.races=1,v=>v.planChanges[0].scheduler.policy.playerId="456"]){
  const v=copy(out);mutate(v);assert.equal(recovery.validSession(v),false);
 }
 c=decision(planned,d.at,0);await assert.rejects(()=>prep("confirm"),/scheduler review/);
 c={...review,record:planned,decision:{kind:"replan",started:base,index:1,at:base+16000,reason:"Bypass",attestedNoAdditionalActions:true,remaining:[train,second],deadline:null,cycleSpend:900}};
 await assert.rejects(()=>prep("replan"),/Scheduler-bound/);
 c={...review,record:planned,decision:{kind:"baseline",started:base,index:1,action:train,sample:obs}};await assert.rejects(()=>prep("baseline"),/Scheduler-bound/);
 c=decision(planned,base+16000,0);const progressed=(await prep("confirm")).after;
 const ps=JSON.parse(val(progressed,sess));assert.equal(ps.index,2);assert.deepEqual(ps.planChanges,out.planChanges);
 c=decision(progressed,base+36000,0);await assert.rejects(()=>prep("confirm"),/Fresh scheduler review/);
 // Fresh review at next action cannot erase the earlier deadline.
 c={...review,record:progressed,decision:{...d,index:2,at:base+37000,remaining:[second],sample:sample(base+36000,{energy:390,stat:1010}),policy:policy(base+36000)}};
 const secondPlan=(await prep("schedule")).after,ss=JSON.parse(val(secondPlan,sess));
 assert.equal(ss.deadline,out.deadline);assert.equal(ss.planChanges.length,2);assert.deepEqual(ss.planChanges[0],out.planChanges[0]);
 c=decision(secondPlan,base+38000,0);const complete=(await prep("confirm")).after;
 const rc={playerId:id,record:complete,journalPending:false};
 const retired=(await retire.prepare(id,rc,true,()=>rc,yes,options)).after;
 assert.deepEqual(JSON.parse(rows(retired,hist)[0].retirement.sessionRaw).planChanges,ss.planChanges);
 assert.equal(rows(retired,spend).at(-1).cost,900);
 const fake=fakeDatabase(before),db=await g.open({indexedDB:fake.indexedDB});
 c=review;const invoke=()=>db.reviewTrainingSchedule(id,copy(c),true,()=>c,guard,options);
 fake.afterPut(()=>{c={...review,journalPending:true}});await assert.rejects(()=>invoke(),/hold/);assert.deepEqual(fake.current,before);
 c=review;fake.afterPut(null);fake.quota(true);await assert.rejects(()=>invoke(),/Quota/);assert.deepEqual(fake.current,before);
 fake.quota(false);assert.equal((await invoke()).status,"committed");const durable=fake.current;
 assert.equal((await invoke()).status,"stale");assert.deepEqual(fake.current,durable);
 db.close();
}
async function changedHeldRun(options){
 const initial=await fixture(options),s=copy(session);
 const midnight=Math.floor((started+55000)/86400000)*86400000;
 s.started=started<midnight?started-55000:started;
 const base=s.started;
 s.deadline=Date.now()+600000;
 let c={...initial,decision:{kind:"create",session:s}},guard=yes;
 const prep=(mode,review=c,approved=true)=>t.prepare(id,review,approved,()=>c,guard,mode,options);
 const active=(await prep("create")).after;
 c=decision(active,base+100,100);const first=(await prep("confirm")).after,typed=JSON.parse(val(first,sess));
 const asHeld=async(record,stored,stageAt=base+2000)=>{
  const records=record.bundle.records.filter(e=>e.section!==sess);
  records.push({section:sess,value:JSON.stringify(stored)});records.sort((a,b)=>a.section.localeCompare(b.section));
  const manifest=await r.observe(JSON.parse(record.bundle.manifestRaw),{records,omitted:[],deleted:record.bundle.markers},id,options);
  return {...record,bundle:{...record.bundle,records,manifestRaw:JSON.stringify(manifest)},
   trainingState:{kind:"held",stageRaw:recovery.stageValue(id,stored,stageAt-1000,stageAt)}};
 };
 const held=await asHeld(first,typed);
 const sample=(at,patch={})=>({playerId:id,source:"API",statKey:"strength",sample:{at,barAt:at,cdAt:at+100,statAt:at+200,refillAt:at+300,energy:120,cap:150,happy:4200,maxHappy:5000,drug:980,booster:300,stat:1005,refillUsed:false,...patch}});
 const policy=(at,patch={})=>({playerId:id,source:"API",sources:Object.fromEntries(["profile","travel","races","factionWars","gym","education","icons"].map(k=>[k,at])),homeReady:true,racingIdle:true,war:null,reservations:[],...patch});
 const freshState={energy:120,happy:4200,drug:980,booster:300,stat:1005};
 const next={...train,at:20,end:20,energy:20,before:freshState,after:{...freshState,energy:100,stat:1025}};
 const later={...train,at:35,end:35,energy:10,before:next.after,after:{...next.after,energy:90,stat:1035}};
 const deadline=Date.now()+300000,reservation={id:"trip",kind:"travel",start:deadline,end:deadline+60000};
 const review={playerId:id,record:held,journalPending:false,decision:{kind:"resumeSchedule",started:base,index:1,at:base+20000,reason:"Reviewed changed restored state",attestedNoAdditionalActions:true,remaining:[next,later],cycleSpend:500,sample:sample(base+19000),policy:policy(base+19000,{reservations:[reservation]})}};
 const d=review.decision;
 c={...review,decision:{kind:"resume",started:base,index:1,at:d.at,reason:d.reason,attestedNoAdditionalActions:true,sample:d.sample}};
 await assert.rejects(()=>prep("resume"),/remaining state/);
 c=review;const released=(await prep("resumeSchedule")).after,out=JSON.parse(val(released,sess));
 assert.equal(released.generation,held.generation+1);assert.deepEqual(released.trainingState,{kind:"active",stageRaw:null});
 assert.equal(out.index,1);assert.deepEqual(out.actions,[typed.actions[0],next,later]);assert.deepEqual(out.completed,typed.completed);
 assert.deepEqual(out.manualConfirmations,typed.manualConfirmations);assert.equal(out.confirmedSpend,100);
 assert.equal(out.cycleSpend,900);assert.equal(out.deadline,deadline);assert.equal(out.notBefore,d.at+1);
 assert.deepEqual(out.heldRecovery,{stageRaw:held.trainingState.stageRaw,at:d.at,reason:d.reason,attestedNoAdditionalActions:true,sample:d.sample,mode:"scheduler"});
 assert.deepEqual(out.planChanges[0].before.remaining,[typed.actions[1]]);
 assert.deepEqual(out.planChanges[0].after.remaining,[next,later]);
 assert.deepEqual(out.planChanges[0].scheduler.sample,d.sample);assert.deepEqual(out.planChanges[0].scheduler.policy,d.policy);
 assert.equal(out.drugUntil,Math.max(typed.drugUntil,d.sample.sample.cdAt+980000));
 assert.equal(out.boosterUntil,d.sample.sample.cdAt+300000);
 assert.equal(recovery.schedulerBound(out),true);assert.equal(recovery.validSession(out,Date.now(),"456"),false);
 for(const row of held.bundle.records.filter(e=>e.section!==sess))assert.equal(val(released,row.section),row.value);
 assert.equal(released.bundle.lineageRaw,held.bundle.lineageRaw);
 for(const patch of [{attestedNoAdditionalActions:false},{index:0},{started:base+1},{reason:""},{at:base+1000},
  {sample:sample(base+1000)},{sample:sample(base+19000,{cap:200})},{sample:sample(base+19000,{refillUsed:true})},
  {sample:sample(base+19000,{energy:119})},{sample:{...d.sample,playerId:"456"}},{policy:{...d.policy,homeReady:false}},
  {policy:{...d.policy,racingIdle:false}},{policy:{...d.policy,war:{start:Date.now()+3600000,end:null}}},
  {remaining:[xanax,next]},{remaining:[{...next,energy:130,after:{...next.after,energy:0}}]},
  {remaining:[{...next,at:1000,end:1000}]}]){
  c={...review,decision:{...d,...patch}};await assert.rejects(()=>prep("resumeSchedule"),/review|chronology|deadline|scheduler|state|Energy|remaining|training/i);
 }
 c=review;await assert.rejects(()=>prep("resumeSchedule",review,false),/review/);
 c={...review,journalPending:true};await assert.rejects(()=>prep("resumeSchedule"),/hold/);
 c=review;guard=()=>false;await assert.rejects(()=>prep("resumeSchedule"),/epoch/);guard=yes;
 c={...review,record:first};await assert.rejects(()=>prep("resumeSchedule"),/held training/);
 c={...review,decision:{...d,kind:"schedule"}};await assert.rejects(()=>prep("schedule"),/Held training/);
 c={...review,record:released};await assert.rejects(()=>prep("resumeSchedule"),/held training/);
 for(const mutate of [v=>delete v.heldRecovery.mode,v=>v.heldRecovery.at--,v=>v.heldRecovery.reason="other review",
  v=>v.heldRecovery.sample.sample.happy=4199,v=>v.planChanges[0].before.notBefore--,
  v=>v.planChanges[0].scheduler.sample.sample.happy=4199,v=>v.drugUntil--,v=>v.actions[0].quantity=2]){
  const v=copy(out);mutate(v);assert.equal(recovery.validSession(v),false);
 }
 c=decision(released,d.at,0);await assert.rejects(()=>prep("confirm"),/scheduler review/);
 c=decision(released,base+21000,0);const progressed=(await prep("confirm")).after,ps=JSON.parse(val(progressed,sess));
 assert.equal(ps.index,2);assert.deepEqual(ps.heldRecovery,out.heldRecovery);
 c=decision(progressed,base+36000,0);await assert.rejects(()=>prep("confirm"),/Fresh scheduler review/);
 c={...review,record:progressed,decision:{...d,kind:"schedule",index:2,at:base+37000,remaining:[later],
  sample:sample(base+36000,{energy:100,stat:1025}),policy:policy(base+36000)}};
 const replanned=(await prep("schedule")).after,rs=JSON.parse(val(replanned,sess));
 assert.equal(rs.deadline,deadline);assert.deepEqual(rs.heldRecovery,out.heldRecovery);
 assert.deepEqual(rs.planChanges[0],out.planChanges[0]);
 c=decision(replanned,base+38000,0);const complete=(await prep("confirm")).after;
 const rc={playerId:id,record:complete,journalPending:false},retired=(await retire.prepare(id,rc,true,()=>rc,yes,options)).after;
 const archive=JSON.parse(rows(retired,hist)[0].retirement.sessionRaw);
 assert.deepEqual(archive.heldRecovery,out.heldRecovery);assert.deepEqual(archive.planChanges,rs.planChanges);assert.equal(rows(retired,spend).at(-1).cost,900);
 // Existing scheduler-bound originals retain their prior review chain.
 // Build an independently reviewed scheduler-bound original, rather
 // than altering an actual released session's recovery provenance.
 c={...review,record:first,decision:{...d,kind:"schedule"}};
 const independentlyScheduled=(await prep("schedule")).after;
 const scheduledHeld=await asHeld(independentlyScheduled,JSON.parse(val(independentlyScheduled,sess)),base+24000);
 const scheduledOriginal=JSON.parse(val(scheduledHeld,sess));
 c={...review,record:scheduledHeld,decision:{...d,at:base+26000,sample:sample(base+25000),policy:policy(base+25000)}};
 const scheduledReleased=JSON.parse(val((await prep("resumeSchedule")).after,sess));
 assert.deepEqual(scheduledReleased.planChanges[0],scheduledOriginal.planChanges[0]);
 assert.equal(scheduledReleased.planChanges.length,2);assert.equal(scheduledReleased.deadline,deadline);
 // Unstarted legacy may replace its original paid plan without creating
 // a paid confirmation or claiming any actual expenditure.
 const untouched=await asHeld(initial.record,s);
 const unstarted={...review,record:untouched,decision:{...d,index:0}};
 c=unstarted;const us=JSON.parse(val((await prep("resumeSchedule")).after,sess));
 assert.equal(us.index,0);assert.deepEqual(us.actions,[next,later]);assert.deepEqual(us.completed,{});
 assert.equal(us.confirmedSpend,0);assert.equal(us.cycleSpend,900);
 const legacy={...typed};delete legacy.manualConfirmations;
 const legacyHeld=await asHeld(first,legacy);c={...review,record:legacyHeld};
 await assert.rejects(()=>prep("resumeSchedule"),/Legacy confirmed progress/);
 const armed={...typed,observationBaseline:sample(base+12000,{energy:400,stat:1000})};
 const armedHeld=await asHeld(first,armed,base+15000);c={...review,record:armedHeld};
 await assert.rejects(()=>prep("resumeSchedule"),/Unresolved held evidence/);
 const expired=await asHeld(first,{...typed,deadline:base+18000});c={...review,record:expired};
 await assert.rejects(()=>prep("resumeSchedule"),/chronology or deadline/);
 const nested=await asHeld(released,out,base+24000);c={...review,record:nested};
 await assert.rejects(()=>prep("resumeSchedule"),/Previously released/);
 const fake=fakeDatabase(held),db=await g.open({indexedDB:fake.indexedDB});
 c=review;const invoke=()=>db.resumeHeldTrainingSchedule(id,copy(c),true,()=>c,guard,options);
 fake.afterPut(()=>{c={...review,journalPending:true}});await assert.rejects(()=>invoke(),/hold/);assert.deepEqual(fake.current,held);
 c=review;fake.afterPut(null);fake.quota(true);await assert.rejects(()=>invoke(),/Quota/);assert.deepEqual(fake.current,held);
 fake.quota(false);assert.equal((await invoke()).status,"committed");const durable=fake.current;
 assert.equal((await invoke()).status,"stale");assert.deepEqual(fake.current,durable);
 assert.equal(JSON.parse(val(durable,sess)).heldRecovery.stageRaw,held.trainingState.stageRaw);db.close();
}
async function resourceRun(options){
 const initial=await fixture(options),s=copy(session);
 const midnight=Math.floor((started+55000)/86400000)*86400000;
 s.started=started<midnight?started-55000:started;
 const base=s.started;
 s.label="Happy jump";s.timing={...s.timing,xanaxCD:25200,ecstasyCD:12900,candyCD:1800,dvdCD:21600};
 let c={...initial,decision:{kind:"create",session:s}},guard=yes;
 const prep=(mode,review=c,approved=true)=>t.prepare(id,review,approved,()=>c,guard,mode,options);
 const active=(await prep("create")).after;
 const sample=(at,patch={})=>({playerId:id,source:"API",statKey:"strength",sample:{at,barAt:at,cdAt:at+100,statAt:at+200,refillAt:at+300,energy:100,cap:150,happy:4000,maxHappy:5000,drug:0,booster:0,stat:1000,refillUsed:false,...patch}});
 const policy=(at,patch={})=>({playerId:id,source:"API",sources:Object.fromEntries(["profile","travel","races","factionWars","gym","education","icons"].map(k=>[k,at])),homeReady:true,racingIdle:true,war:null,reservations:[],...patch});
 const resources=(k,at,patch={})=>({playerId:id,source:"API",kind:k,
  sources:k==="refill"?{money:at}:{inventory:at,itemCatalog:at,perks:at},
  item:k==="refill"?null:{id:1234,name:{xanax:"Xanax",ecstasy:"Ecstasy",candy:"Lollipop",dvd:"Erotic DVD"}[k],category:["xanax","ecstasy"].includes(k)?"Drug":k==="candy"?"Candy":"Booster",owned:5,happyGain:k==="candy"?25:k==="dvd"?2500:null},
  points:k==="refill"?30:null,drugAllowed:["xanax","ecstasy"].includes(k)?true:null,reserveXanax:k==="xanax"?0:null,
  boosterCap:["candy","dvd"].includes(k)?86400:null,unitSeconds:k==="candy"?1800:k==="dvd"?21600:null,...patch});
 const before={energy:100,happy:4000,drug:0,booster:0,stat:1000};
 const effects={xanax:{energy:350,happy:4075,drug:25200},ecstasy:{happy:8000,drug:12900},candy:{happy:4025,booster:1800},dvd:{happy:6500,booster:21600},refill:{energy:150}};
 const make=(k,record=active,stamp=base+14000,patch={})=>{
  const ss=JSON.parse(val(record,sess)),after={...before,...effects[k]};
  const step={type:k,at:0,end:0,quantity:1,energy:null,before,after,reason:null};
  const gym={...train,at:10,end:10,before:after,after:{...after,energy:after.energy-10,stat:1010}};
  return {playerId:id,record,journalPending:false,decision:{kind:"schedule",started:ss.started,index:ss.index,at:stamp+1000,reason:"Reviewed owned resource",attestedNoAdditionalActions:true,remaining:[step,gym],cycleSpend:900,sample:sample(stamp),policy:policy(stamp),resources:resources(k,stamp),...patch}};
 };
 for(const k of Object.keys(effects)){
  const review=make(k);c=review;
  const planned=(await prep("schedule")).after,out=JSON.parse(val(planned,sess));
  assert.equal(planned.generation,active.generation+1);assert.equal(out.index,0);
  assert.deepEqual(out.actions,review.decision.remaining);
  assert.deepEqual(out.planChanges[0].scheduler.resources,review.decision.resources);
  assert.deepEqual(out.planChanges[0].scheduler.savedBounds,{drugUntil:0,boosterUntil:0});
  assert.equal(out.confirmedSpend,0);assert.equal(val(planned,spend),val(active,spend));
  assert.equal(val(planned,"activity-spend"),val(active,"activity-spend"));
  assert.equal(recovery.validSession(out,Date.now(),"456"),false);
  c=decision(planned,base+16000,100);await assert.rejects(()=>prep("confirm"),/cost must remain unknown/);
  c=decision(planned,base+16000,null);
  const progressed=(await prep("confirm")).after,ps=JSON.parse(val(progressed,sess));
  assert.equal(ps.index,1);assert.equal(ps.confirmedSpend,0);assert.equal(ps.manualConfirmations[0].estimatedCost,null);
  assert.deepEqual(ps.planChanges,out.planChanges);assert.equal(val(progressed,spend),val(active,spend));
  if(k==="xanax"||k==="ecstasy")assert.equal(ps.drugUntil,base+16000+(k==="xanax"?28800000:14400000));
  if(k==="candy"||k==="dvd")assert.equal(ps.boosterUntil,base+16000+(86400+(k==="candy"?1800:21600))*1000);
  if(k==="refill")assert.equal(ps.refillDay,Math.floor((base+16000)/86400000));
  c=decision(progressed,base+27000,0);await assert.rejects(()=>prep("confirm"),/Fresh scheduler review/);
  const a=review.decision.remaining[1],freshState={...a.before,refillUsed:k==="refill"};
  c={playerId:id,record:progressed,journalPending:false,decision:{kind:"schedule",started:base,index:1,at:base+29000,reason:"Fresh gym review",attestedNoAdditionalActions:true,remaining:[a],cycleSpend:null,sample:sample(base+28000,freshState),policy:policy(base+28000)}};
  const next=(await prep("schedule")).after,ns=JSON.parse(val(next,sess));
  assert.equal(ns.cycleSpend,900);assert.deepEqual(ns.planChanges[0],out.planChanges[0]);
  c=decision(next,base+30000,0);const complete=(await prep("confirm")).after;
  const rc={playerId:id,record:complete,journalPending:false},retired=(await retire.prepare(id,rc,true,()=>rc,yes,options)).after;
  assert.deepEqual(JSON.parse(rows(retired,hist)[0].retirement.sessionRaw).planChanges,ns.planChanges);
  assert.equal(rows(retired,spend).at(-1).cost,900);
  for(const mutate of [v=>v.planChanges[0].scheduler.resources.source="cache",v=>v.planChanges[0].scheduler.resources.kind="train",
    v=>v.planChanges[0].scheduler.resources.sources=Object.fromEntries(Object.keys(v.planChanges[0].scheduler.resources.sources).map(k=>[k,1])),
    v=>v.planChanges[0].after.remaining[0].quantity=2]){
    const x=copy(ps);mutate(x);assert.equal(recovery.validSession(x),false);
  }
  if(k==="xanax"||k==="ecstasy"){const x=copy(ps);x.drugUntil--;assert.equal(recovery.validSession(x),false);}
  if(k==="candy"||k==="dvd"){const x=copy(ps);x.boosterUntil--;assert.equal(recovery.validSession(x),false);}
 }
 const review=make("xanax"),d=review.decision,res=d.resources;
 for(const patch of [{resources:{...res,item:{...res.item,owned:0}}},{resources:{...res,drugAllowed:false}},
  {resources:{...res,reserveXanax:5}},{resources:{...res,playerId:"456"}},
  {resources:{...res,sources:{...res.sources,inventory:d.at-120001}}},
  {resources:{...res,item:{...res.item,name:"Ecstasy"}}},{resources:{...res,points:30}},
  {sample:sample(base+14000,{drug:1})},{remaining:[{...d.remaining[0],quantity:2},d.remaining[1]]},
  {remaining:[d.remaining[0],d.remaining[0]]},{remaining:[{...d.remaining[0],after:{...d.remaining[0].after,energy:351}},d.remaining[1]]},
  {policy:policy(base+14000,{reservations:[{id:"trip",kind:"travel",start:Date.now()+600000,end:Date.now()+660000}]})},
  {policy:policy(base+14000,{war:{start:Date.now()+72*3600000,end:null}}),resources:{...res,item:{...res.item,owned:4}}}]){
   c={...review,decision:{...d,...patch}};await assert.rejects(()=>prep("schedule"),/resource|review|inventory|policy|state|projection|deadline|consumable|cooldown|owned item/i);
 }
 const candy=make("candy"),cr=candy.decision.resources;
 for(const patch of [{resources:{...cr,item:{...cr.item,happyGain:35}}},{resources:{...cr,item:{...cr.item,name:"Unknown candy"}}},
  {resources:{...cr,boosterCap:172800}},{resources:{...cr,unitSeconds:900}},
  {remaining:[{...candy.decision.remaining[0],reason:"Manual Max Candy; quantity unverified"}]},
  {sample:sample(base+14000,{booster:86000})}]){
   c={...candy,decision:{...candy.decision,...patch}};await assert.rejects(()=>prep("schedule"),/resource|review|capacity|state|consumable|booster/i);
 }
 const refillReview=make("refill"),rr=refillReview.decision.resources;
 for(const patch of [{resources:{...rr,points:29}},{resources:{...rr,points:null}},
  {sample:sample(base+14000,{refillUsed:true})},{sample:sample(base+14000,{energy:150})}]){
   c={...refillReview,decision:{...refillReview.decision,...patch}};await assert.rejects(()=>prep("schedule"),/refill|state|review/i);
 }
 c=review;await assert.rejects(()=>prep("schedule",review,false),/review/);
 c={...review,journalPending:true};await assert.rejects(()=>prep("schedule"),/hold/);
 c=review;guard=()=>false;await assert.rejects(()=>prep("schedule"),/epoch/);guard=yes;
 // A retained conservative cooldown survives the first paid action and
 // must be respected even when a later supplied sample says zero.
 c=review;const planned=(await prep("schedule")).after;
 c=decision(planned,base+16000,null);const progressed=(await prep("confirm")).after;
 c=make("xanax",progressed,base+28000);
 await assert.rejects(()=>prep("schedule"),/cooldown/);
 const fake=fakeDatabase(active),db=await g.open({indexedDB:fake.indexedDB});
 c=review;const invoke=()=>db.reviewTrainingSchedule(id,copy(c),true,()=>c,guard,options);
 fake.afterPut(()=>{c={...review,journalPending:true}});await assert.rejects(()=>invoke(),/hold/);assert.deepEqual(fake.current,active);
 c=review;fake.afterPut(null);fake.quota(true);await assert.rejects(()=>invoke(),/Quota/);assert.deepEqual(fake.current,active);
 fake.quota(false);assert.equal((await invoke()).status,"committed");const durable=fake.current;
 assert.equal((await invoke()).status,"stale");assert.deepEqual(fake.current,durable);db.close();
}
async function historicalResourceRun(options){
 const originalNow=Date.now,base=Math.floor(originalNow()/86400000)*86400000-86400000+3600000;
 let clock=base+20000;Date.now=()=>clock;
 try{
 const initial=await fixture(options),s=copy(session);
 s.started=base;s.label="Happy jump";s.timing={...s.timing,xanaxCD:25200,ecstasyCD:12900,candyCD:1800,dvdCD:21600};
 let c={...initial,decision:{kind:"create",session:s}},guard=yes;
 const prep=(mode,review=c,approved=true)=>t.prepare(id,review,approved,()=>c,guard,mode,options);
 const active=(await prep("create")).after;
 const sample=(at,patch={})=>({playerId:id,source:"API",statKey:"strength",sample:{at,barAt:at,cdAt:at+100,statAt:at+200,refillAt:at+300,energy:100,cap:150,happy:4000,maxHappy:5000,drug:0,booster:0,stat:1000,refillUsed:false,...patch}});
 const policy=(at,patch={})=>({playerId:id,source:"API",sources:Object.fromEntries(["profile","travel","races","factionWars","gym","education","icons"].map(k=>[k,at])),homeReady:true,racingIdle:true,war:null,reservations:[],...patch});
 const before={energy:100,happy:4000,drug:0,booster:0,stat:1000};
 const effects={xanax:{energy:350,happy:4075,drug:25200},ecstasy:{happy:8000,drug:12900},candy:{happy:4025,booster:1800},dvd:{happy:6500,booster:21600},refill:{energy:150}};
 const plans={};
 for(const k of Object.keys(effects)){
  clock=base+20000;
  const stamp=base+14000,after={...before,...effects[k]},step={type:k,at:0,end:0,quantity:1,energy:null,before,after,reason:null};
  const gym={...train,at:10,end:10,before:after,after:{...after,energy:after.energy-10,stat:1010}};
  const resource={playerId:id,source:"API",kind:k,sources:k==="refill"?{money:stamp}:{inventory:stamp,itemCatalog:stamp,perks:stamp},
   item:k==="refill"?null:{id:1234,name:{xanax:"Xanax",ecstasy:"Ecstasy",candy:"Lollipop",dvd:"Erotic DVD"}[k],category:["xanax","ecstasy"].includes(k)?"Drug":k==="candy"?"Candy":"Booster",owned:5,happyGain:k==="candy"?25:k==="dvd"?2500:null},
   points:k==="refill"?45:null,drugAllowed:["xanax","ecstasy"].includes(k)?true:null,reserveXanax:k==="xanax"?0:null,
   boosterCap:["candy","dvd"].includes(k)?86400:null,unitSeconds:k==="candy"?1800:k==="dvd"?21600:null};
  const review={playerId:id,record:active,journalPending:false,decision:{kind:"schedule",started:base,index:0,at:stamp+1000,reason:"Reviewed resource",attestedNoAdditionalActions:true,remaining:[step,gym],cycleSpend:900,sample:sample(stamp),policy:policy(stamp),resources:resource}};
  c=review;const planned=(await prep("schedule")).after,out=JSON.parse(val(planned,sess));
  // Advance the clock beyond the original authorization window while
  // leaving the exact persisted before-observation untouched.
  clock=base+241000;const postAt=base+240000;
  const observed={...after,drug:Math.max(0,after.drug-200),booster:Math.max(0,after.booster-200),refillUsed:k==="refill"};
  const post={playerId:id,source:"API",kind:k,at:postAt+200,item:resource.item?{id:resource.item.id,name:resource.item.name,category:resource.item.category,owned:4}:null,points:k==="refill"?15:null};
  const d={kind:"recoverResource",started:base,index:0,action:step,at:clock,reason:"Reviewed delayed evidence",attestedExactAction:true,attestedNoOtherActions:true,sample:sample(postAt,observed),post};
  const historical={playerId:id,record:planned,journalPending:false,decision:d};plans[k]={review,planned,historical};
  c=decision(planned,clock,null);await assert.rejects(()=>prep("confirm"),/Fresh scheduler review/);
  c=historical;const progressed=(await prep("recoverResource")).after,ps=JSON.parse(val(progressed,sess));
  assert.equal(progressed.generation,planned.generation+1);assert.equal(ps.index,1);
  assert.deepEqual(ps.completed,{0:null});assert.deepEqual(ps.recovered,{0:true});assert.deepEqual(ps.manualConfirmations,{});
  const o=ps.observedConfirmations[0];
  assert.deepEqual(o.baseline,out.planChanges[0].scheduler.sample);assert.deepEqual(o.after,d.sample);
  assert.deepEqual(o.historical,{at:d.at,earliest:out.notBefore,reason:d.reason,attestedExactAction:true,attestedNoOtherActions:true,post,actualQuantities:null});
  assert.equal(o.estimatedCost,null);assert.equal(ps.lastConfirmed,d.at);assert.equal(ps.confirmedSpend,0);
  assert.equal(ps.notBefore,d.at+10000);assert.deepEqual(ps.planChanges,out.planChanges);assert.deepEqual(ps.actions,out.actions);
  assert.equal(val(progressed,spend),val(planned,spend));assert.equal(val(progressed,"activity-spend"),val(planned,"activity-spend"));
  assert.equal(progressed.bundle.lineageRaw,planned.bundle.lineageRaw);
  if(k==="refill")assert.equal(ps.refillDay,Math.floor(postAt/86400000));
  if(k==="xanax"||k==="ecstasy")assert.equal(ps.drugUntil,d.at+(k==="xanax"?28800000:14400000));
  if(k==="candy"||k==="dvd")assert.equal(ps.boosterUntil,d.at+(86400+(k==="candy"?1800:21600))*1000);
  assert.equal(recovery.validSession(ps,clock,"456"),false);
  for(const mutate of [v=>v.observedConfirmations[0].historical.actualQuantities=1,v=>v.observedConfirmations[0].historical.earliest++,
    v=>v.observedConfirmations[0].historical.attestedNoOtherActions=false,v=>v.observedConfirmations[0].historical.post.playerId="456",
    v=>v.observedConfirmations[0].historical.post.at=base+1000,v=>v.observedConfirmations[0].estimatedCost=10,
    v=>v.observedConfirmations[0].after.sample.stat++,v=>v.observedConfirmations[0].baseline.sample.energy++,
    v=>v.planChanges[0].scheduler.resources=null,v=>v.observedConfirmations[0].historical=null]){
   const x=copy(ps);mutate(x);assert.equal(recovery.validSession(x),false);
  }
  clock=base+260000;
  c=decision(progressed,base+259000,0);await assert.rejects(()=>prep("confirm"),/Fresh scheduler review/);
  // A new gym review must follow the historical review high-water.
  const state={...observed},tail={...gym,before:{energy:state.energy,happy:state.happy,drug:state.drug,booster:state.booster,stat:state.stat},after:{energy:state.energy-10,happy:state.happy,drug:state.drug,booster:state.booster,stat:1010}};
  c={playerId:id,record:progressed,journalPending:false,decision:{kind:"schedule",started:base,index:1,at:base+259000,reason:"Fresh gym review",attestedNoAdditionalActions:true,remaining:[tail],cycleSpend:null,sample:sample(base+258000,state),policy:policy(base+258000)}};
  const next=(await prep("schedule")).after;
  clock=base+261000;c=decision(next,clock,0);const complete=(await prep("confirm")).after;
  const rc={playerId:id,record:complete,journalPending:false},retired=(await retire.prepare(id,rc,true,()=>rc,yes,options)).after;
  const archived=JSON.parse(rows(retired,hist)[0].retirement.sessionRaw);
  assert.deepEqual(archived.observedConfirmations,ps.observedConfirmations);assert.equal(archived.confirmedSpend,0);
  assert.equal(rows(retired,spend).at(-1).cost,900);
 }
 clock=base+241000;
 const {historical:review,planned}=plans.candy,d=review.decision;
 for(const patch of [{attestedExactAction:false},{attestedNoOtherActions:false},{reason:""},{index:1},{at:base+14000},
  {sample:{...d.sample,playerId:"456"}},{post:{...d.post,source:"cache"}},{post:{...d.post,item:{...d.post.item,owned:3}}},
  {post:{...d.post,item:{...d.post.item,id:1235}}},{post:{...d.post,at:base+230000}},
  {sample:sample(base+240000,{...d.sample.sample,stat:1001})},{sample:sample(base+240000,{...d.sample.sample,happy:4050})},
  {sample:sample(base+240000,{...d.sample.sample,booster:0})}]){
  c={...review,decision:{...d,...patch}};await assert.rejects(()=>prep("recoverResource"),/exact next|review|evidence|observation/i);
 }
 // Raw observations and eligibility balances are different. Preserve
 // both and require a raw post-action delta rather than a reserve delta.
 for(const k of ["candy","refill","xanax"]){
  const {review:prior,historical}=plans[k],r0=prior.decision.resources;
  const rawBalance=k==="refill"?{observed:75,reserved:30}:k==="xanax"?{observed:5,reserved:2}:{observed:7,reserved:2};
  const resources={...r0,rawBalance,...(k==="xanax"?{reserveXanax:2}:{})};
  clock=base+20000;
  c={...prior,decision:{...prior.decision,resources:{...resources,rawBalance:{...rawBalance,observed:rawBalance.observed+1}}}};
  await assert.rejects(()=>prep("schedule"),/balance/);
  c={...prior,decision:{...prior.decision,resources}};
  const scheduled=(await prep("schedule")).after;
  clock=base+241000;
  const p=historical.decision.post,post=k==="refill"?{...p,points:45}:{...p,item:{...p.item,owned:rawBalance.observed-1}};
  if(k!=="xanax"){
   c={...historical,record:scheduled};await assert.rejects(()=>prep("recoverResource"),/evidence/);
  }
  c={...historical,record:scheduled,decision:{...historical.decision,post}};
  const recovered=(await prep("recoverResource")).after,saved=JSON.parse(val(recovered,sess));
  assert.equal(saved.index,1);assert.equal(saved.confirmedSpend,0);
  assert.deepEqual(saved.planChanges[0].scheduler.resources.rawBalance,rawBalance);
  assert.deepEqual(saved.observedConfirmations[0].historical.post,post);
  const corrupted=copy(saved);corrupted.planChanges[0].scheduler.resources.rawBalance.reserved++;
  assert.equal(recovery.validSession(corrupted,clock,id),false);
 }
 clock=base+241000;
 const refill=plans.refill.historical;
 c={...refill,decision:{...refill.decision,post:{...refill.decision.post,points:16}}};await assert.rejects(()=>prep("recoverResource"),/evidence/);
 c={...refill,decision:{...refill.decision,sample:{...refill.decision.sample,sample:{...refill.decision.sample.sample,refillUsed:false}}}};await assert.rejects(()=>prep("recoverResource"),/evidence/);
 // Distinguish evidence crossing the saved deadline from a review
 // made after the deadline for evidence that predates it.
 for(const deadline of [base+200000,base+240500]){
  clock=base+20000;
  const original=plans.candy.review,policy={...original.decision.policy,reservations:[{id:"trip",kind:"travel",start:deadline,end:deadline+60000}]};
  c={...original,decision:{...original.decision,policy}};
  const restricted=(await prep("schedule")).after;
  clock=base+241000;c={...review,record:restricted};
  if(deadline<base+240000)await assert.rejects(()=>prep("recoverResource"),/evidence/);
  else{
   const settled=(await prep("recoverResource")).after,ss=JSON.parse(val(settled,sess));
   assert.equal(ss.deadline,deadline);assert.equal(ss.index,1);assert.equal(ss.completed[0],null);
  }
 }
 clock=base+2000000;
 const late=sample(base+1999000,{...d.sample.sample,at:base+1999000,barAt:base+1999000,cdAt:base+1999100,statAt:base+1999200,refillAt:base+1999300});
 c={...review,decision:{...d,at:clock,sample:late,post:{...d.post,at:base+1999200}}};await assert.rejects(()=>prep("recoverResource"),/evidence/);
 c=review;await assert.rejects(()=>prep("recoverResource"),/observation|review/);
 clock=base+241000;
 c={...review,record:active};await assert.rejects(()=>prep("recoverResource"),/exact next|resource review/i);
 c=review;await assert.rejects(()=>prep("recoverResource",review,false),/review/);
 c={...review,journalPending:true};await assert.rejects(()=>prep("recoverResource"),/hold/);
 c=review;guard=()=>false;await assert.rejects(()=>prep("recoverResource"),/epoch/);guard=yes;
 const fake=fakeDatabase(planned),db=await g.open({indexedDB:fake.indexedDB});
 c=review;const invoke=()=>db.recoverTrainingResource(id,copy(c),true,()=>c,guard,options);
 fake.afterPut(()=>{c={...review,journalPending:true}});await assert.rejects(()=>invoke(),/hold/);assert.deepEqual(fake.current,planned);
 c=review;fake.afterPut(null);fake.quota(true);await assert.rejects(()=>invoke(),/Quota/);assert.deepEqual(fake.current,planned);
 fake.quota(false);assert.equal((await invoke()).status,"committed");const durable=fake.current;
 assert.equal((await invoke()).status,"stale");assert.deepEqual(fake.current,durable);db.close();
 // Retain ambiguity without silently interpreting the conflicting pair.
 clock=base+241000;
 const uncertain={kind:"unresolvedResource",started:d.started,index:d.index,action:d.action,at:d.at,reason:"Inventory and action count disagree",category:"resource-mismatch",sample:d.sample,post:{...d.post,item:{...d.post.item,owned:3}}};
 const ur={...review,decision:uncertain};c=ur;
 const locked=(await prep("unresolvedResource")).after,ls=JSON.parse(val(locked,sess)),original=JSON.parse(val(planned,sess));
 const expected={index:0,reviewAt:original.planChanges.at(-1).at,at:uncertain.at,reason:uncertain.reason,category:uncertain.category,sample:uncertain.sample,post:uncertain.post,actualQuantities:null,estimatedCost:null};
 assert.deepEqual(ls,{...original,unresolvedResources:[expected]});
 assert.equal(locked.generation,planned.generation+1);assert.equal(val(locked,spend),val(planned,spend));
 assert.equal(val(locked,"activity-spend"),val(planned,"activity-spend"));assert.equal(locked.bundle.lineageRaw,planned.bundle.lineageRaw);
 assert.equal(recovery.reviewWatermark(ls),uncertain.at);assert.equal(recovery.validSession(ls,clock,"456"),false);
 for(const change of [v=>v.unresolvedResources[0].actualQuantities=1,v=>v.unresolvedResources[0].estimatedCost=1,v=>v.unresolvedResources[0].index=1,
  v=>v.unresolvedResources[0].reviewAt++,v=>v.unresolvedResources[0].post.playerId="456",v=>v.unresolvedResources[0].category="done",
  v=>v.unresolvedResources[0].sample.sample.at=base,v=>v.unresolvedResources.push(copy(v.unresolvedResources[0])),v=>v.unresolvedResources[0].reason=""]){
  const x=copy(ls);change(x);assert.equal(recovery.validSession(x,clock,id),false);
 }
 for(const patch of [{reason:""},{category:"done"},{post:{...uncertain.post,playerId:"456"}},{post:{...uncertain.post,item:{...uncertain.post.item,id:999}}},
  {post:{...uncertain.post,at:base+230000}},{sample:{...uncertain.sample,playerId:"456"}},{category:"missing-resource"},{at:base+14000},{index:1}]){
  c={...ur,decision:{...uncertain,...patch}};await assert.rejects(()=>prep("unresolvedResource"),/review|evidence|observation|exact next/i);
 }
 c=ur;await assert.rejects(()=>prep("unresolvedResource",ur,false),/review/);
 c={...ur,journalPending:true};await assert.rejects(()=>prep("unresolvedResource"),/hold/);
 c=ur;guard=()=>false;await assert.rejects(()=>prep("unresolvedResource"),/epoch/);guard=yes;
 for(const mode of ["confirm","baseline","observe","replan","recover","schedule","recoverResource"]){
  c={...review,record:locked};await assert.rejects(()=>prep(mode),/Unresolved historical resource evidence/);
 }
 c={...ur,record:locked};await assert.rejects(()=>prep("unresolvedResource"),/Fresh unresolved/);
 let current=locked;
 for(let i=1;i<=4;i++){
  clock=base+241000+i*10000;
  const at=clock-1000,next={...uncertain,at:clock,category:"missing-resource",reason:"Resource snapshot unavailable",sample:sample(at),post:null};
  c={...ur,record:current,decision:next};
  if(i===4){await assert.rejects(()=>prep("unresolvedResource"),/capacity/);break;}
  current=(await prep("unresolvedResource")).after;
  assert.equal(JSON.parse(val(current,sess)).unresolvedResources.length,i+1);
 }
 const finalSession=JSON.parse(val(current,sess));assert.deepEqual(finalSession.unresolvedResources[0],expected);
 const arcContext={playerId:id,record:current,journalPending:false},archiveRecord=(await retire.prepare(id,arcContext,true,()=>arcContext,yes,options)).after;
 const archivedRow=rows(archiveRecord,hist)[0],archived=JSON.parse(archivedRow.retirement.sessionRaw);
 assert.deepEqual(archived,finalSession);assert.deepEqual(archivedRow.confirmed,[]);assert.deepEqual(archivedRow.completed,{});
 assert.equal(archivedRow.reservedSpend,900);assert.equal(val(archiveRecord,spend),val(planned,spend));
 assert.equal(recovery.unresolvedRefillConflict(archived,clock),true);assert.equal(recovery.unresolvedRefillConflict(archived,clock+86400000),false);
 const disposition={kind:"archiveUncertain",started:finalSession.started,index:finalSession.index,at:clock,reason:"Retire unresolved history",category:"unresolved-resource",attestedUnresolved:true};
 const dispositionContext={...arcContext,decision:disposition},disposed=(await retire.prepare(id,dispositionContext,true,()=>dispositionContext,yes,options,true)).after;
 const disposedRow=rows(disposed,hist)[0];assert.deepEqual(disposedRow.retirement.disposition,disposition);
 assert.deepEqual(JSON.parse(disposedRow.retirement.sessionRaw),finalSession);assert.deepEqual(disposedRow.confirmed,[]);
 assert.equal(val(disposed,spend),val(current,spend));assert.equal(recovery.archivedRefillConflict(disposedRow,clock),true);

 clock+=1000;
 const later=copy(s);later.started=clock;later.actions=[{...refill.decision.action,at:0,end:0}];later.drugRisk=false;
 c={playerId:id,record:archiveRecord,journalPending:false,decision:{kind:"create",session:later}};
 const nextCycle=(await prep("create")).after;
 clock+=1000;c=decision(nextCycle,clock,null);await assert.rejects(()=>prep("confirm"),/Prior refill attribution/);
 clock=base+241000;
 const f2=fakeDatabase(planned),db2=await g.open({indexedDB:f2.indexedDB});
 c=ur;const save=()=>db2.retainUnresolvedTrainingResource(id,copy(c),true,()=>c,guard,options);
 f2.afterPut(()=>{c={...ur,journalPending:true}});await assert.rejects(()=>save(),/hold/);assert.deepEqual(f2.current,planned);
 c=ur;f2.afterPut(null);f2.quota(true);await assert.rejects(()=>save(),/Quota/);assert.deepEqual(f2.current,planned);
 f2.quota(false);assert.equal((await save()).status,"committed");const saved=f2.current;
 assert.equal((await save()).status,"stale");assert.deepEqual(f2.current,saved);db2.close();
 }finally{Date.now=originalNow;}
}
async function heldResourceRun(options){
 const realNow=Date.now,base=Math.floor(realNow()/86400000)*86400000-86400000+3600000;
 let clock=base+20000;Date.now=()=>clock;
 try{
 const initial=await fixture(options),original=copy(session);
 original.started=base;original.label="Happy jump";
 original.timing={...original.timing,xanaxCD:25200,ecstasyCD:12900,candyCD:1800,dvdCD:21600};
 const asHeld=async(record,stored,stageAt=base+2000)=>{
  const records=record.bundle.records.filter(e=>e.section!==sess);
  records.push({section:sess,value:JSON.stringify(stored)});records.sort((a,b)=>a.section.localeCompare(b.section));
  const manifest=await r.observe(JSON.parse(record.bundle.manifestRaw),{records,omitted:[],deleted:record.bundle.markers},id,options);
  return {...record,bundle:{...record.bundle,records,manifestRaw:JSON.stringify(manifest)},trainingState:{kind:"held",stageRaw:recovery.stageValue(id,stored,stageAt-1000,stageAt)}};
 };
 const held=await asHeld(initial.record,original);
 const sample=(at,patch={})=>({playerId:id,source:"API",statKey:"strength",sample:{at,barAt:at,cdAt:at+100,statAt:at+200,refillAt:at+300,energy:150,cap:150,happy:5000,maxHappy:5000,drug:0,booster:0,stat:1000,refillUsed:false,...patch}});
 const policy=(at,patch={})=>({playerId:id,source:"API",sources:Object.fromEntries(["profile","travel","races","factionWars","gym","education","icons"].map(k=>[k,at])),homeReady:true,racingIdle:true,war:null,reservations:[],...patch});
 let c,guard=yes;
 const prep=(mode,review=c,approved=true)=>t.prepare(id,review,approved,()=>c,guard,mode,options);
 const plain={playerId:id,record:held,journalPending:false,decision:{kind:"resume",started:base,index:0,at:base+10000,reason:"Compatible restoration",attestedNoAdditionalActions:true,sample:sample(base+9000)}};
 c=plain;const released=(await prep("resume")).after,rs=JSON.parse(val(released,sess));
 const before={energy:120,happy:4200,drug:0,booster:300,stat:1005};
 const gym={...train,at:0,end:0,before,after:{...before,energy:110,stat:1015}};
 const changed={...plain,decision:{...plain.decision,kind:"resumeSchedule",remaining:[gym],cycleSpend:900,sample:sample(base+9000,before),policy:policy(base+9000)}};
 c=changed;const reconciled=(await prep("resumeSchedule")).after,cs=JSON.parse(val(reconciled,sess));
 const effects={xanax:{energy:370,happy:4275,drug:25200},ecstasy:{happy:8400,drug:12900},candy:{happy:4225,booster:2100},dvd:{happy:6700,booster:21900},refill:{energy:150}};
 const make=(record,k,stamp=base+14000,patch={})=>{
  const saved=JSON.parse(val(record,sess)),after={...before,...effects[k]};
  const step={type:k,at:0,end:0,quantity:1,energy:null,before,after,reason:null};
  const tail={...train,at:10,end:10,before:after,after:{...after,energy:after.energy-10,stat:1015}};
  const resources={playerId:id,source:"API",kind:k,sources:k==="refill"?{money:stamp}:{inventory:stamp,itemCatalog:stamp,perks:stamp},
   item:k==="refill"?null:{id:1234,name:{xanax:"Xanax",ecstasy:"Ecstasy",candy:"Lollipop",dvd:"Erotic DVD"}[k],category:["xanax","ecstasy"].includes(k)?"Drug":k==="candy"?"Candy":"Booster",owned:5,happyGain:k==="candy"?25:k==="dvd"?2500:null},
   points:k==="refill"?45:null,drugAllowed:["xanax","ecstasy"].includes(k)?true:null,reserveXanax:k==="xanax"?0:null,
   boosterCap:["candy","dvd"].includes(k)?86400:null,unitSeconds:k==="candy"?1800:k==="dvd"?21600:null};
  return {playerId:id,record,journalPending:false,decision:{kind:"schedule",started:base,index:saved.index,at:stamp+1000,reason:"Fresh owned-resource review after release",attestedNoAdditionalActions:true,remaining:[step,tail],cycleSpend:500,sample:sample(stamp,before),policy:policy(stamp),resources,...patch}};
 };
 for(const record of [released,reconciled])for(const k of Object.keys(effects)){
  clock=base+20000;
  const previous=JSON.parse(val(record,sess)),review=make(record,k),d=review.decision;c=review;
  const scheduled=(await prep("schedule")).after,out=JSON.parse(val(scheduled,sess)),entry=out.planChanges.at(-1);
  assert.deepEqual(out.heldRecovery,previous.heldRecovery);assert.deepEqual(entry.scheduler.savedBounds,{drugUntil:previous.drugUntil,boosterUntil:previous.boosterUntil});
  assert.deepEqual(entry.scheduler.resources,d.resources);assert.equal(out.cycleSpend,900);assert.equal(out.index,0);
  assert.deepEqual(out.planChanges.slice(0,-1),previous.planChanges??[]);
  assert.equal(val(scheduled,spend),val(record,spend));
  for(const mutate of [v=>v.planChanges.at(-1).scheduler.savedBounds.drugUntil--,v=>v.planChanges.at(-1).scheduler.savedBounds.boosterUntil--,
    v=>v.planChanges.at(-1).scheduler.savedBounds.drugUntil++,v=>v.planChanges.at(-1).scheduler.resources.sources[Object.keys(d.resources.sources)[0]]=base+9000,
    v=>v.heldRecovery.stageRaw="{}",v=>v.heldRecovery.attestedNoAdditionalActions=false]){
    const x=copy(out);mutate(x);assert.equal(recovery.validSession(x,clock,id),false);
  }
  c=decision(scheduled,base+16000,100);await assert.rejects(()=>prep("confirm"),/cost must remain unknown/);
  c=decision(scheduled,base+16000,null);const progressed=(await prep("confirm")).after,ps=JSON.parse(val(progressed,sess));
  assert.equal(ps.index,1);assert.equal(ps.confirmedSpend,0);assert.deepEqual(ps.heldRecovery,previous.heldRecovery);
  const bounds={drugUntil:previous.drugUntil,boosterUntil:previous.boosterUntil};
  if(k==="xanax"||k==="ecstasy")bounds.drugUntil=base+16000+(k==="xanax"?28800000:14400000);
  if(k==="candy"||k==="dvd")bounds.boosterUntil=base+16000+(86400+(k==="candy"?1800:21600))*1000;
  assert.equal(ps.drugUntil,bounds.drugUntil);assert.equal(ps.boosterUntil,bounds.boosterUntil);
  for(const key of ["drugUntil","boosterUntil"]){const x=copy(ps);x[key]--;assert.equal(recovery.validSession(x,clock,id),false);}
  clock=base+32000;c=decision(progressed,base+30000,0);await assert.rejects(()=>prep("confirm"),/Fresh scheduler review/);
  const tail=d.remaining[1],after=tail.before;
  c={...review,record:progressed,decision:{kind:"schedule",started:base,index:1,at:base+31000,reason:"Fresh gym review",attestedNoAdditionalActions:true,remaining:[tail],cycleSpend:null,sample:sample(base+30000,{...after,refillUsed:k==="refill"}),policy:policy(base+30000)}};
  const next=(await prep("schedule")).after;clock=base+33000;c=decision(next,clock,0);const completed=(await prep("confirm")).after;
  const rc={playerId:id,record:completed,journalPending:false},retired=(await retire.prepare(id,rc,true,()=>rc,yes,options)).after,archive=JSON.parse(rows(retired,hist)[0].retirement.sessionRaw);
  assert.deepEqual(archive.heldRecovery,previous.heldRecovery);assert.equal(archive.drugUntil,bounds.drugUntil);assert.equal(archive.boosterUntil,bounds.boosterUntil);
  assert.deepEqual(archive.planChanges.at(-2),entry);assert.equal(rows(retired,spend).at(-1).cost,900);
 }
 // No approval of resources as part of the initial release.
 clock=base+20000;
 const candyReview=make(reconciled,"candy"),d=candyReview.decision;
 c={...changed,decision:{...changed.decision,resources:d.resources}};await assert.rejects(()=>prep("resumeSchedule"),/review/);
 c={...candyReview,decision:{...d,resources:{...d.resources,sources:{...d.resources.sources,inventory:base+9000}}}};
 await assert.rejects(()=>prep("schedule"),/retained evidence|reviewed remaining plan/);
 const blocked=copy(original);blocked.drugUntil=base+3600000;
 // An untouched legacy record cannot claim saved cooldown bounds; seed
 // a genuinely typed original with no confirmed actions instead.
 blocked.manualConfirmations={};
 const typedHeld=await asHeld(initial.record,blocked);
 c={...plain,record:typedHeld};const boundRelease=(await prep("resume")).after;
 c=make(boundRelease,"xanax");await assert.rejects(()=>prep("schedule"),/cooldown/);
 const boosted=copy(original);boosted.manualConfirmations={};boosted.boosterUntil=base+86400000;
 const boosterHeld=await asHeld(initial.record,boosted);
 c={...plain,record:boosterHeld};const boosterRelease=(await prep("resume")).after;
 c=make(boosterRelease,"candy");await assert.rejects(()=>prep("schedule"),/capacity/);
 // Plain release with a pre-scheduler manual action has no exact
 // post-release resource provenance; keep that path ineligible.
 c=decision(released,base+12000,100);const unscheduled=(await prep("confirm")).after;
 c=make(unscheduled,"candy");await assert.rejects(()=>prep("schedule"),/retained evidence|reviewed remaining plan/);
 // Advisory suffix stays in review history, not executable actions.
 const advisory=[{type:"xanax",at:base+300000,quantity:1},
  {type:"ecstasy",at:base+300000+28800000,quantity:1},
  {type:"refill",at:base+33000000,quantity:1}];
 const advisoryReview={...candyReview,decision:{...d,advisory}};
 c=advisoryReview;const advised=(await prep("schedule")).after,as=JSON.parse(val(advised,sess));
 assert.deepEqual(as.planChanges.at(-1).scheduler.advisory,advisory);
 assert.deepEqual(as.actions,d.remaining);assert.equal(as.index,0);assert.equal(as.confirmedSpend,0);
 assert.equal(val(advised,spend),val(reconciled,spend));
 for(const invalid of [[],Array(9).fill(advisory[0]),[{...advisory[0],quantity:2}],
  [{...advisory[0],eligible:true}],[{...advisory[0],at:base+20000}],
  [advisory[0],{...advisory[1],at:advisory[0].at+1000}],
  [advisory[2],{...advisory[2],at:advisory[2].at+1000}],
  [{...advisory[0],at:base+90000000}],[{type:"externalHappy",at:base+300000,quantity:1}],
  [{type:"dvd",at:base+300000,quantity:1}]]){
  c={...advisoryReview,decision:{...advisoryReview.decision,advisory:invalid}};
  await assert.rejects(()=>prep("schedule"),/advisory/i);
  const corrupt=copy(as);corrupt.planChanges.at(-1).scheduler.advisory=invalid;
  assert.equal(recovery.validSession(corrupt,clock,id),false);
 }
 c={...changed,decision:{...changed.decision,advisory}};await assert.rejects(()=>prep("resumeSchedule"),/review/);
 c={...advisoryReview,decision:{...advisoryReview.decision,policy:policy(base+14000,{reservations:[{id:"event",kind:"event",start:base+600000,end:base+660000}]})}};
 await assert.rejects(()=>prep("schedule"),/advisory.*(deadline|clearance)/i);
 c=decision(advised,base+16000,null);const advanced=(await prep("confirm")).after,adv=JSON.parse(val(advanced,sess));
 assert.equal(adv.index,1);assert.deepEqual(adv.planChanges.at(-1).scheduler.advisory,advisory);
 assert.deepEqual(adv.actions,d.remaining);assert.equal(adv.confirmedSpend,0);
 clock=base+32000;c=decision(advanced,base+30000,0);await assert.rejects(()=>prep("confirm"),/Fresh scheduler review/);
 const ac={playerId:id,record:advanced,journalPending:false},ar=(await retire.prepare(id,ac,true,()=>ac,yes,options)).after;
 assert.deepEqual(JSON.parse(rows(ar,hist)[0].retirement.sessionRaw).planChanges.at(-1).scheduler.advisory,advisory);
 assert.equal(rows(ar,hist)[0].confirmed.length,1);
 clock=base+20000;
 // Historical matching after a compatible release preserves both
 // independent sources of evidence and keeps execution time unknown.
 c=candyReview;const planned=(await prep("schedule")).after;
 clock=base+241000;const postAt=base+240000,item=d.resources.item;
 const observed={...d.remaining[0].after,booster:1874};
 const post={playerId:id,source:"API",kind:"candy",at:postAt+200,item:{id:item.id,name:item.name,category:item.category,owned:4},points:null};
 c={...candyReview,record:planned,decision:{kind:"recoverResource",started:base,index:0,action:d.remaining[0],at:clock,reason:"Reviewed historical held-origin evidence",attestedExactAction:true,attestedNoOtherActions:true,sample:sample(postAt,observed),post}};
 const recovered=(await prep("recoverResource")).after,hs=JSON.parse(val(recovered,sess));
 assert.deepEqual(hs.heldRecovery,cs.heldRecovery);assert.equal(hs.completed[0],null);assert.equal(hs.observedConfirmations[0].estimatedCost,null);
 assert.equal(hs.boosterUntil,clock+(86400+1800)*1000);
 // Atomic schedule write failure and replay.
 clock=base+20000;c=candyReview;const fake=fakeDatabase(reconciled),db=await g.open({indexedDB:fake.indexedDB});
 const invoke=()=>db.reviewTrainingSchedule(id,copy(c),true,()=>c,guard,options);
 fake.afterPut(()=>{c={...candyReview,journalPending:true}});await assert.rejects(()=>invoke(),/hold/);assert.deepEqual(fake.current,reconciled);
 c=candyReview;fake.afterPut(null);fake.quota(true);await assert.rejects(()=>invoke(),/Quota/);assert.deepEqual(fake.current,reconciled);
 fake.quota(false);assert.equal((await invoke()).status,"committed");const durable=fake.current;
 assert.equal((await invoke()).status,"stale");assert.deepEqual(fake.current,durable);db.close();
 }finally{Date.now=realNow;}
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
