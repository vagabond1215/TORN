"use strict";
// Disposable same-origin native acceptance. Synthetic session records are
// seeded directly ONLY by this fixture; production has no enrollment path.
const assert=require("node:assert/strict");
const {randomUUID}=require("node:crypto");
const {readFile}=require("node:fs/promises");
const {createServer}=require("node:http");
const {join}=require("node:path");
const {setTimeout:delay}=require("node:timers/promises");
const {chromium}=require("playwright-core");
const modules=["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store","account-training-retirement","account-training-lifecycle"];
const server=createServer(async(req,res)=>{
 if(req.url==="/"){res.writeHead(200,{"Content-Type":"text/html"}).end("<!doctype html><title>Training retirement fixture</title>");return;}
 const name=modules.find(n=>req.url==="/"+n+".js");
 if(!name){res.writeHead(404).end();return;}
 try{res.writeHead(200,{"Content-Type":"text/javascript"}).end(await readFile(join(__dirname,"../..",name+".js")));}catch{res.writeHead(500).end();}
});
async function page(context,origin,name,id){
 const tab=await context.newPage();await tab.goto(origin);
 for(const mod of modules)await tab.addScriptTag({url:origin+mod+".js"});
 await tab.evaluate(async({name,id})=>{
  let epoch=0,db=await tornAccountTransactionStore.open({name});
  const lease=()=>{const captured=epoch;return ()=>epoch===captured;};
  window.fixture={
   seed:async({held=false,many=false,resumable=false,heldResources=false}={})=>{
    const now=Date.now(),started=now-60000,initial={energy:150,happy:5000,drug:0,booster:0,stat:1000};
    const boosted={...initial,energy:400,drug:1000};
    const train=(at)=>({type:"train",at,end:at,quantity:1,energy:10,before:boosted,after:{...boosted,energy:390,stat:1010},reason:null});
    const actions=[{type:"xanax",at:0,end:0,quantity:1,energy:null,before:initial,after:boosted,reason:null},...Array.from({length:many?399:1},(_,i)=>train(i+1))];
    const index=resumable?0:many?actions.length:1,completed=Object.fromEntries(Array.from({length:index},(_,i)=>[i,held?null:started+100+i]));
    const session={version:1,label:"Maximum Energy",source:"optimal-budget",stat:"Strength",statKey:"strength",budget:900,excludeOwned:true,confirmedSpend:held?0:100,periods:[1,7,28].map(days=>({days,gain:null,value:null,energy:null,costs:null})),drugRisk:true,started,index,actions,cycleSpend:held?null:900,notBefore:0,completed,timing:{xanaxCD:1000,ecstasyCD:1000,boosterCap:86400,candyCD:100,dvdCD:100},gym:{name:"Gym",energy:10},maxEnergy:150,...(resumable?{}:held?{recovered:{0:true}}:{lastConfirmed:started+100+index-1})};
    if(heldResources)session.timing.candyCD=1800;
    if(!tornTrainingRecovery.validSession(session))throw Error("Invalid synthetic session");
    const trainingState={kind:held?"held":"active",stageRaw:held?tornTrainingRecovery.stageValue(id,session,now-(heldResources?6000:2000),now-(heldResources?5000:1000)):null};
    const old={started:started-100*86400000,at:started-100*86400000+10,cost:50};
    const records=[{section:"activity-spend",value:JSON.stringify([{id:"manual-old",kind:"war",at:old.at,cost:123,source:"Manual confirmation"}])},{section:"calendar-events",value:"[]"},{section:"notes:gym",value:"keep"},{section:"training-session-review",value:JSON.stringify(session)},{section:"training-spend-estimates",value:JSON.stringify([old])}].sort((a,b)=>a.section.localeCompare(b.section));
    const omitted=[],manifest=await tornAccountRevisions.observe(tornAccountRevisions.empty(id),{records,omitted},id),lineage=await tornCalendarLineage.initialize({records,omitted,manifest},id);
    const record={version:1,playerId:id,generation:1,bundle:{records,omitted,markers:[],manifestRaw:JSON.stringify(manifest),lineageRaw:JSON.stringify(lineage)},trainingState};
    await tornAccountTransactionStore.verifyTrainingRecord(record,id);
    await new Promise((resolve,reject)=>{
     const open=indexedDB.open(name,1);open.onerror=()=>reject(open.error);
     open.onsuccess=()=>{
      const raw=open.result,tx=raw.transaction("accounts","readwrite");
      tx.oncomplete=()=>{raw.close();resolve();};tx.onabort=()=>{raw.close();reject(tx.error);};
      tx.objectStore("accounts").add(record);
     };
    });
    return record;
   },
   seedIdle:async()=>{
    const now=Date.now(),old={started:now-100*86400000,at:now-100*86400000+10,cost:50},p="torn-city-guide:";
    const m=new Map([[p+"activity-events:"+id,"[]"],[p+"activity-spend-ledger:"+id,JSON.stringify([{id:"manual-old",kind:"war",at:old.at,cost:123,source:"Manual confirmation"}])],[p+"training-spend:"+id,JSON.stringify([old])],[p+"v1:profile:"+id+":notes:gym","keep"]]);
    const source={get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};
    const snap=tornAccountStorage.snapshot(source,id),manifest=await tornAccountRevisions.observe(tornAccountRevisions.empty(id),snap,id);
    source.setItem(tornAccountRevisions.key(id),JSON.stringify(manifest));
    source.setItem(p+"calendar-lineage:v1:"+id,JSON.stringify(await tornCalendarLineage.initialize({...snap,manifest},id)));
    const guard=lease(),review=await tornAccountTransactionStore.reviewLegacy(source,id,guard);
    return db.initialize(source,id,review,true,guard);
   },
   review:async()=>{const captured=epoch;return {record:(await db.readTrainingRetirement(id,lease())).record,epoch:captured};},
   lifecycle:async({review,decision,interrupt=null})=>{
    let evidence={playerId:id,record:review.record,journalPending:false,decision};
    const guard=()=>epoch===review.epoch,original=IDBObjectStore.prototype.put,transaction=IDBDatabase.prototype.transaction;
    if(interrupt==="completed-epoch")IDBDatabase.prototype.transaction=function(...args){
     const tx=transaction.apply(this,args);
     if(tx.mode==="readwrite")tx.addEventListener("complete",()=>{epoch++;},{once:true});
     return tx;
    };
    else if(interrupt)IDBObjectStore.prototype.put=function(...args){
     const req=original.apply(this,args);
     req.addEventListener("success",()=>{
      if(interrupt==="epoch")fixture.rotate();
      else if(interrupt==="hold")evidence={...evidence,journalPending:true};
      else if(interrupt==="close")db.close();
     },{once:true});
     return req;
    };
    try{return await db[({create:"createTraining",confirm:"confirmTrainingAction",baseline:"armTrainingObservation",observe:"confirmObservedTrainingAction",replan:"replanTraining",recover:"recoverTrainingCheckpoint",resume:"resumeHeldTraining",schedule:"reviewTrainingSchedule",resumeSchedule:"resumeHeldTrainingSchedule",recoverResource:"recoverTrainingResource",unresolvedResource:"retainUnresolvedTrainingResource"})[decision.kind]](id,evidence,true,()=>evidence,guard);}
    finally{IDBObjectStore.prototype.put=original;IDBDatabase.prototype.transaction=transaction;}
   },
   read:()=>db.readTrainingRetirement(id,lease()),
   ordinaryRead:()=>db.read(id,lease()),
   otherOwner:()=>db.readTrainingRetirement("999999914",lease()),
   rotate:()=>{epoch++;db.abortPending();},
   retire:async({review,interrupt=null,decision=null})=>{
    let evidence={playerId:id,record:review.record,journalPending:false,...(decision?{decision}:{})};
    const guard=()=>epoch===review.epoch,original=IDBObjectStore.prototype.put,transaction=IDBDatabase.prototype.transaction;
    if(interrupt==="completed-epoch")IDBDatabase.prototype.transaction=function(...args){
     const tx=transaction.apply(this,args);
     if(tx.mode==="readwrite")tx.addEventListener("complete",()=>{epoch++;},{once:true});
     return tx;
    };
    else if(interrupt)IDBObjectStore.prototype.put=function(...args){
     const req=original.apply(this,args);
     req.addEventListener("success",()=>{
      if(interrupt==="epoch")fixture.rotate();
      else if(interrupt==="hold")evidence={...evidence,journalPending:true};
      else if(interrupt==="close")db.close();
     },{once:true});
     return req;
    };
    try{return await db[decision?"retireUncertainTraining":"retireTraining"](id,evidence,true,()=>evidence,guard);}
    finally{IDBObjectStore.prototype.put=original;IDBDatabase.prototype.transaction=transaction;}
   },
   reopen:async()=>{db.close();db=await tornAccountTransactionStore.open({name});}
  };
 },{name,id});
 return tab;
}
const val=(r,s)=>r.bundle.records.find(x=>x.section===s)?.value;
function check(before,after,held,disposition=null){
 assert.equal(after.generation,before.generation+1);assert.equal(after.trainingState,undefined);
 assert.equal(val(after,"training-session-review"),undefined);assert.ok(after.bundle.markers.includes("training-session-review"));
 const s=JSON.parse(val(before,"training-session-review")),archive=JSON.parse(val(after,"training-cycle-history"));
 assert.equal(archive.length,1);assert.deepEqual(archive[0].confirmed,disposition?[]:s.actions.slice(0,s.index));assert.deepEqual(archive[0].completed,disposition?{}:s.completed);
 if(disposition)assert.deepEqual(archive[0].retirement.disposition,disposition);
 assert.equal(archive[0].retirement.sessionRaw,val(before,"training-session-review"));assert.equal(archive[0].retirement.stageRaw,before.trainingState.stageRaw);
 assert.equal(archive[0].reservedSpend,s.cycleSpend);assert.equal(archive[0].confirmedSpend,disposition?0:s.confirmedSpend);
 assert.equal(val(after,"activity-spend"),val(before,"activity-spend"));assert.equal(val(after,"notes:gym"),val(before,"notes:gym"));
 assert.equal(after.bundle.lineageRaw,before.bundle.lineageRaw);
 const ledger=JSON.parse(val(before,"training-spend-estimates"));
 const reserve=s.index?Math.max(s.cycleSpend??0,s.confirmedSpend):0;
 const added=reserve>0;
 if(!added)assert.equal(val(after,"training-spend-estimates"),val(before,"training-spend-estimates"));
 else assert.deepEqual(JSON.parse(val(after,"training-spend-estimates")),[...ledger,{started:s.started,at:archive[0].ended,cost:reserve}]);
 const prior=JSON.parse(before.bundle.manifestRaw).entries,next=JSON.parse(after.bundle.manifestRaw).entries;
 for(const e of prior){
  const n=next.find(x=>x.section===e.section);
  if(e.section==="training-session-review"||added&&e.section==="training-spend-estimates")assert.equal(n.ancestors[0],e.revision);
  else assert.deepEqual(n,e);
 }
 assert.equal(next.find(x=>x.section==="training-session-review").digest,null);
}
async function scenario(context,origin,held,quota=false,uncertain=false){
 const name="torn-retirement-fixture:"+randomUUID(),id="999999913",a=await page(context,origin,name,id),b=await page(context,origin,name,id);
 try{
  const before=await a.evaluate(({held,quota})=>fixture.seed({held,many:quota}),{held,quota});
  const saved=JSON.parse(val(before,"training-session-review"));
  const decision=uncertain?{kind:"archiveUncertain",started:saved.started,index:saved.index,at:Date.now(),reason:"Unattributed legacy history",category:"legacy-unattributed",attestedUnresolved:true}:null;
  await assert.rejects(()=>a.evaluate(()=>fixture.ordinaryRead()),/authoritative/);
  assert.equal((await b.evaluate(()=>fixture.otherOwner())).status,"absent");
  const first=await a.evaluate(()=>fixture.review());
  for(const interrupt of ["hold","epoch","close"]){
   const review=await a.evaluate(()=>fixture.review());
   await assert.rejects(()=>a.evaluate(args=>fixture.retire(args),{review,interrupt,decision}),/hold|epoch|closed|abort/i);
   assert.deepEqual((await b.evaluate(()=>fixture.read())).record,before);
   if(interrupt==="close")await a.evaluate(()=>fixture.reopen());
  }
  // Same-owner reconnect cannot reauthorize a previously captured review.
  await assert.rejects(()=>a.evaluate(args=>fixture.retire(args),{review:first,decision}),/epoch/);
  if(quota){
   const devtools=await context.newCDPSession(a),securityOrigin=new URL(origin).origin;
   try{
    await devtools.send("Storage.overrideQuotaForOrigin",{origin:securityOrigin,quotaSize:4096});
    const usage=await devtools.send("Storage.getUsageAndQuota",{origin:securityOrigin});assert.equal(usage.overrideActive,true);assert.equal(usage.quota,4096);
    await delay(31000);
    const review=await a.evaluate(()=>fixture.review());
    await assert.rejects(()=>a.evaluate(review=>fixture.retire({review}),review),/QuotaExceededError/i);
    assert.deepEqual((await b.evaluate(()=>fixture.read())).record,before);
   }finally{try{await devtools.send("Storage.overrideQuotaForOrigin",{origin:securityOrigin});}finally{await devtools.detach();}}
  }
  const [ar,br]=await Promise.all([a.evaluate(()=>fixture.review()),b.evaluate(()=>fixture.review())]);
  const out=await Promise.all([a.evaluate(args=>fixture.retire(args),{review:ar,decision}),b.evaluate(args=>fixture.retire(args),{review:br,decision})]);
  assert.deepEqual(out.map(x=>x.status).sort(),["committed","stale"]);assert.equal(out.find(x=>x.status==="committed").estimateAdded,!held);
  const final=(await a.evaluate(()=>fixture.ordinaryRead())).record;check(before,final,held,decision);
  assert.deepEqual((await b.evaluate(()=>fixture.ordinaryRead())).record,final);
  assert.equal((await a.evaluate(args=>fixture.retire(args),{review:ar,decision})).status,"stale");
  await a.evaluate(()=>fixture.reopen());assert.deepEqual((await a.evaluate(()=>fixture.ordinaryRead())).record,final);
 }finally{await Promise.all([a.close(),b.close()]);}
}
async function completedEpoch(context,origin){
 const name="torn-retirement-fixture:"+randomUUID(),id="999999913",a=await page(context,origin,name,id),b=await page(context,origin,name,id);
 try{
  const before=await a.evaluate(()=>fixture.seed()),review=await a.evaluate(()=>fixture.review());
  const out=await a.evaluate(review=>fixture.retire({review,interrupt:"completed-epoch"}),review);
  assert.equal(out.status,"committed");assert.equal(out.current,false);
  check(before,(await b.evaluate(()=>fixture.ordinaryRead())).record,false);
  await assert.rejects(()=>a.evaluate(review=>fixture.retire({review}),review),/epoch/);
 }finally{await Promise.all([a.close(),b.close()]);}
}
async function lifecycle(context,origin,observedMode=false,replanMode=false,checkpointMode=false,schedulerMode=false,resourceMode=false,historicalResourceMode=false,unresolvedMode=false){
 const name="torn-lifecycle-fixture:"+randomUUID(),id="999999913",a=await page(context,origin,name,id),b=await page(context,origin,name,id);
 try{
  assert.equal((await a.evaluate(()=>fixture.seedIdle())).status,"committed");
  const idle=(await a.evaluate(()=>fixture.ordinaryRead())).record,baseStart=Date.now()-60000;
  const started=(observedMode||replanMode||checkpointMode||schedulerMode)&&Math.floor(baseStart/86400000)!==Math.floor((baseStart+40000)/86400000)?baseStart-45000:baseStart;
  const state={energy:150,happy:5000,drug:0,booster:0,stat:1000},boost={...state,energy:400,drug:1000};
  const actions=[{type:"xanax",at:0,end:0,quantity:1,energy:null,before:state,after:boost,reason:null},
   {type:"train",at:10,end:10,quantity:1,energy:10,before:boost,after:{...boost,energy:390,stat:1010},reason:null}];
  if(checkpointMode||schedulerMode)actions.push({...actions[1],at:20,end:20,before:actions[1].after,after:{...actions[1].after,energy:380,stat:1020}});
  const session={version:1,label:"Maximum Energy",source:"optimal-budget",stat:"Strength",statKey:"strength",budget:900,excludeOwned:true,confirmedSpend:0,periods:[1,7,28].map(days=>({days,gain:null,value:null,energy:null,costs:null})),drugRisk:true,started,index:0,actions,cycleSpend:900,notBefore:0,completed:{},timing:{xanaxCD:1000,ecstasyCD:1000,boosterCap:86400,candyCD:100,dvdCD:100},gym:{name:"Gym",energy:10},maxEnergy:150};
  if(resourceMode)session.timing.candyCD=1800;
  const create={kind:"create",session};
  const first=await a.evaluate(()=>fixture.review());
  for(const interrupt of ["hold","epoch","close"]){
   const review=await a.evaluate(()=>fixture.review());
   await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review,decision:create,interrupt}),/hold|epoch|closed|abort/i);
   assert.deepEqual((await b.evaluate(()=>fixture.ordinaryRead())).record,idle);
   if(interrupt==="close")await a.evaluate(()=>fixture.reopen());
  }
  await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review:first,decision:create}),/epoch/);
  const race=async decision=>{
   const [ar,br]=await Promise.all([a.evaluate(()=>fixture.review()),b.evaluate(()=>fixture.review())]);
   const out=await Promise.all([a.evaluate(args=>fixture.lifecycle(args),{review:ar,decision}),b.evaluate(args=>fixture.lifecycle(args),{review:br,decision})]);
   assert.deepEqual(out.map(x=>x.status).sort(),["committed","stale"]);
   assert.equal((await a.evaluate(args=>fixture.lifecycle(args),{review:ar,decision})).status,"stale");
   const record=(await a.evaluate(()=>fixture.read())).record;
   assert.deepEqual((await b.evaluate(()=>fixture.read())).record,record);
   return record;
  };
  const created=await race(create);assert.equal(created.generation,2);
  assert.deepEqual(created.trainingState,{kind:"active",stageRaw:null});
  await assert.rejects(()=>a.evaluate(()=>fixture.ordinaryRead()),/authoritative/);
  const confirm={kind:"confirm",started,index:0,action:actions[0],at:started+100,estimatedCost:100};
  for(const interrupt of ["hold","epoch","close"]){
   const review=await a.evaluate(()=>fixture.review());
   await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review,decision:confirm,interrupt}),/hold|epoch|closed|abort/i);
   assert.deepEqual((await b.evaluate(()=>fixture.read())).record,created);
   if(interrupt==="close")await a.evaluate(()=>fixture.reopen());
  }
  const confirmed=await race(confirm),s=JSON.parse(val(confirmed,"training-session-review"));
  assert.equal(confirmed.generation,3);assert.equal(s.index,1);assert.equal(s.confirmedSpend,100);
  assert.deepEqual(s.manualConfirmations,{0:{at:started+100,estimatedCost:100}});
  assert.deepEqual(s.actions,actions);assert.equal(val(confirmed,"activity-spend"),val(idle,"activity-spend"));
  assert.equal(val(confirmed,"training-spend-estimates"),val(idle,"training-spend-estimates"));
  let complete,expectedManual={0:{at:started+100,estimatedCost:100}},expectedObserved,expectedChanges,expectedCheckpoint;
  if(schedulerMode){
   const sample=(at,patch={})=>({playerId:id,source:"API",statKey:"strength",sample:{at,barAt:at,cdAt:at+100,statAt:at+200,refillAt:at+300,energy:400,cap:150,happy:5000,maxHappy:5000,drug:1000,booster:0,stat:1000,refillUsed:false,...patch}});
   const policy=at=>({playerId:id,source:"API",sources:Object.fromEntries(["profile","travel","races","factionWars","gym","education","icons"].map(k=>[k,at])),homeReady:true,racingIdle:true,war:null,reservations:[]});
   const reservation={id:"race-reservation",kind:"racing",start:Date.now()+600000,end:Date.now()+660000};
   const decision={kind:"schedule",started,index:1,at:started+15000,reason:"Reviewed scheduler and gym plan",attestedNoAdditionalActions:true,remaining:actions.slice(1),cycleSpend:900,sample:sample(started+14000),policy:{...policy(started+14000),reservations:[reservation]}};
   if(resourceMode){
    const before=actions[1].before,after={...before,happy:5025,booster:1800};
    const candy={type:"candy",at:10,end:10,quantity:1,energy:null,before,after,reason:null};
    const gym={...actions[2],before:after,after:{...after,energy:390,stat:1010}};
    decision.remaining=[candy,gym];
    const at=started+14000;
    decision.resources={playerId:id,source:"API",kind:"candy",sources:{inventory:at,itemCatalog:at,perks:at},item:{id:1234,name:"Lollipop",category:"Candy",owned:5,happyGain:25},points:null,drugAllowed:null,reserveXanax:null,boosterCap:86400,unitSeconds:1800};
   }
   for(const interrupt of ["hold","epoch","close"]){
    const review=await a.evaluate(()=>fixture.review());
    await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review,decision,interrupt}),/hold|epoch|closed|abort/i);
    assert.deepEqual((await b.evaluate(()=>fixture.read())).record,confirmed);
    if(interrupt==="close")await a.evaluate(()=>fixture.reopen());
   }
   const scheduled=await race(decision);
   const ss=JSON.parse(val(scheduled,"training-session-review"));
   assert.equal(ss.deadline,reservation.start);assert.equal(ss.index,1);
   assert.deepEqual(ss.planChanges[0].scheduler.policy,decision.policy);
   await b.evaluate(()=>fixture.reopen());assert.deepEqual((await b.evaluate(()=>fixture.read())).record,scheduled);
   if(resourceMode){
    assert.deepEqual(ss.planChanges[0].scheduler.resources,decision.resources);
    const review=await a.evaluate(()=>fixture.review());
    await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review,decision:{kind:"confirm",started,index:1,action:decision.remaining[0],at:started+16000,estimatedCost:100}}),/cost must remain unknown/);
   }
   if(unresolvedMode){
    const at=started+17000,sampleAfter=sample(started+16000,{...decision.remaining[0].after,drug:998}),item=decision.resources.item;
    const post={playerId:id,source:"API",kind:"candy",at:started+16200,item:{id:item.id,name:item.name,category:item.category,owned:item.owned-2},points:null};
    const unresolved={kind:"unresolvedResource",started,index:1,action:decision.remaining[0],at,reason:"Inventory count is ambiguous",category:"resource-mismatch",sample:sampleAfter,post};
    for(const interrupt of ["hold","epoch","close"]){
     const reviewed=await a.evaluate(()=>fixture.review());
     await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review:reviewed,decision:unresolved,interrupt}),/hold|epoch|closed|abort/i);
     assert.deepEqual((await b.evaluate(()=>fixture.read())).record,scheduled);
     if(interrupt==="close")await a.evaluate(()=>fixture.reopen());
    }
    const locked=await race(unresolved),lockedSession=JSON.parse(val(locked,"training-session-review"));
    const entry={index:1,reviewAt:decision.at,at,reason:unresolved.reason,category:unresolved.category,sample:sampleAfter,post,actualQuantities:null,estimatedCost:null};
    assert.deepEqual(lockedSession,{...ss,unresolvedResources:[entry]});
    await b.evaluate(()=>fixture.reopen());assert.deepEqual((await b.evaluate(()=>fixture.read())).record,locked);
    const reviewed=await a.evaluate(()=>fixture.review());
    await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review:reviewed,decision:{kind:"confirm",started,index:1,action:decision.remaining[0],at:started+18000,estimatedCost:null}}),/Unresolved historical resource evidence/);
    const retirement=await b.evaluate(()=>fixture.review());
    assert.equal((await b.evaluate(review=>fixture.retire({review}),retirement)).status,"committed");
    const final=(await a.evaluate(()=>fixture.ordinaryRead())).record;
    check(locked,final,false);
    assert.deepEqual(JSON.parse(JSON.parse(val(final,"training-cycle-history"))[0].retirement.sessionRaw).unresolvedResources,[entry]);
    return;
   }
   let progressed;
   if(historicalResourceMode){
    const at=started+17000,after=sample(started+16000,{...decision.remaining[0].after,drug:998});
    const item=decision.resources.item,post={playerId:id,source:"API",kind:"candy",at:started+16200,item:{id:item.id,name:item.name,category:item.category,owned:item.owned-1},points:null};
    const recovery={kind:"recoverResource",started,index:1,action:decision.remaining[0],at,reason:"Reviewed historical resource",attestedExactAction:true,attestedNoOtherActions:true,sample:after,post};
    const review=await a.evaluate(()=>fixture.review());
    await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review,decision:{...recovery,post:{...post,item:{...post.item,owned:3}}}}),/Ambiguous historical resource evidence/);
    for(const interrupt of ["hold","epoch","close"]){
     const reviewed=await a.evaluate(()=>fixture.review());
     await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review:reviewed,decision:recovery,interrupt}),/hold|epoch|closed|abort/i);
     assert.deepEqual((await b.evaluate(()=>fixture.read())).record,scheduled);
     if(interrupt==="close")await a.evaluate(()=>fixture.reopen());
    }
    progressed=await race(recovery);
    expectedObserved={1:{baseline:decision.sample,after,estimatedCost:null,historical:{at,earliest:ss.notBefore,reason:recovery.reason,attestedExactAction:true,attestedNoOtherActions:true,post,actualQuantities:null}}};
    const recovered=JSON.parse(val(progressed,"training-session-review"));
    assert.deepEqual(recovered.observedConfirmations,expectedObserved);
    assert.equal(recovered.completed[1],null);assert.equal(recovered.lastConfirmed,at);
    await b.evaluate(()=>fixture.reopen());assert.deepEqual((await b.evaluate(()=>fixture.read())).record,progressed);
   }else{
    progressed=await race({kind:"confirm",started,index:1,action:decision.remaining[0],at:started+16000,estimatedCost:null});
    expectedManual[1]={at:started+16000,estimatedCost:null};
   }
   const review=await a.evaluate(()=>fixture.review());
   await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review,decision:{kind:"confirm",started,index:2,action:actions[2],at:started+30000,estimatedCost:null}}),/Fresh scheduler review/);
   const {resources:ignored,...gymDecision}=decision;
   const next=decision.remaining[1];
   const decision2={...gymDecision,index:2,at:started+31000,remaining:[next],sample:sample(started+30000,resourceMode?{...next.before}:{energy:390,stat:1010}),policy:policy(started+30000)};
   const revised=await race(decision2),revisedSession=JSON.parse(val(revised,"training-session-review"));
   assert.equal(revisedSession.deadline,reservation.start);assert.deepEqual(revisedSession.planChanges[0],ss.planChanges[0]);
   expectedChanges=revisedSession.planChanges;
   complete=await race({kind:"confirm",started,index:2,action:next,at:started+32000,estimatedCost:null});
   expectedManual[2]={at:started+32000,estimatedCost:null};
  }else if(checkpointMode){
   const sample=(at,patch={})=>({playerId:id,source:"API",statKey:"strength",sample:{at,barAt:at,cdAt:at+100,statAt:at+200,refillAt:at+300,energy:400,cap:150,happy:5000,maxHappy:5000,drug:988,booster:0,stat:1000,refillUsed:false,...patch}});
   const before=sample(started+12000),after=sample(started+32000,{energy:380,stat:1020,drug:968,happy:4990});
   const armed=await race({kind:"baseline",started,index:1,action:actions[1],sample:before});
   await b.evaluate(()=>fixture.reopen());assert.deepEqual((await b.evaluate(()=>fixture.read())).record,armed);
   const decision={kind:"recover",started,index:1,through:3,at:started+33000,reason:"Reviewed historical gym prefix",attestedPrefix:true,attestedNoOtherActions:true,sample:after};
   for(const interrupt of ["hold","epoch","close"]){
    const review=await a.evaluate(()=>fixture.review());
    await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review,decision,interrupt}),/hold|epoch|closed|abort/i);
    assert.deepEqual((await b.evaluate(()=>fixture.read())).record,armed);
    if(interrupt==="close")await a.evaluate(()=>fixture.reopen());
   }
   complete=await race(decision);
   expectedCheckpoint=[{from:1,through:3,at:decision.at,reason:decision.reason,attestedPrefix:true,attestedNoOtherActions:true,baseline:before,after,estimatedCost:null,actualQuantities:null}];
   const recovered=JSON.parse(val(complete,"training-session-review"));
   assert.deepEqual(recovered.completed,{0:started+100,1:null,2:null});
   assert.deepEqual(recovered.checkpointConfirmations,expectedCheckpoint);
   assert.equal(recovered.confirmedSpend,100);assert.deepEqual(recovered.manualConfirmations,expectedManual);
   assert.equal(recovered.observationBaseline,undefined);
  }else if(replanMode){
   const stamp=started+12000,sample={playerId:id,source:"API",statKey:"strength",sample:{at:stamp,barAt:stamp,cdAt:stamp+100,statAt:stamp+200,refillAt:stamp+300,energy:400,cap:150,happy:5000,maxHappy:5000,drug:988,booster:0,stat:1000,refillUsed:false}};
   const armed=await race({kind:"baseline",started,index:1,action:actions[1],sample});
   const replacement={...actions[1],at:30,end:30,energy:20,after:{...actions[1].after,energy:380,stat:1020}};
   const plan={kind:"replan",started,index:1,at:started+20000,reason:"Reviewed Energy change",attestedNoAdditionalActions:true,remaining:[replacement],deadline:null,cycleSpend:500};
   for(const interrupt of ["hold","epoch","close"]){
    const review=await a.evaluate(()=>fixture.review());
    await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review,decision:plan,interrupt}),/hold|epoch|closed|abort/i);
    assert.deepEqual((await b.evaluate(()=>fixture.read())).record,armed);
    if(interrupt==="close")await a.evaluate(()=>fixture.reopen());
   }
   const replanned=await race(plan);assert.equal(replanned.generation,5);
   const revised=JSON.parse(val(replanned,"training-session-review"));
   assert.deepEqual(revised.actions,[actions[0],replacement]);assert.deepEqual(revised.manualConfirmations,expectedManual);
   assert.deepEqual(revised.planChanges[0].baseline,sample);assert.deepEqual(revised.planChanges[0].before.remaining,[actions[1]]);
   assert.equal(revised.cycleSpend,900);assert.equal(revised.observationBaseline,undefined);expectedChanges=revised.planChanges;
   await b.evaluate(()=>fixture.reopen());assert.deepEqual((await b.evaluate(()=>fixture.read())).record,replanned);
   complete=await race({kind:"confirm",started,index:1,action:replacement,at:started+30000,estimatedCost:null});
   expectedManual[1]={at:started+30000,estimatedCost:null};
  }else if(observedMode){
   const sample=(at,patch={})=>({playerId:id,source:"API",statKey:"strength",sample:{at,barAt:at,cdAt:at+100,statAt:at+200,refillAt:at+300,energy:400,cap:150,happy:5000,maxHappy:5000,drug:1000,booster:0,stat:1000,refillUsed:false,...patch}});
   const before=sample(started+15000),after=sample(started+25000,{energy:390,drug:990,stat:1010,happy:4995});
   const baseline={kind:"baseline",started,index:1,action:actions[1],sample:before},observe={kind:"observe",started,index:1,action:actions[1],sample:after,estimatedCost:null};
   const armed=await race(baseline);assert.equal(armed.generation,4);
   assert.deepEqual(JSON.parse(val(armed,"training-session-review")).observationBaseline,before);
   await b.evaluate(()=>fixture.reopen());assert.deepEqual((await b.evaluate(()=>fixture.read())).record,armed);
   for(const interrupt of ["hold","epoch","close"]){
    const review=await a.evaluate(()=>fixture.review());
    await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review,decision:observe,interrupt}),/hold|epoch|closed|abort/i);
    assert.deepEqual((await b.evaluate(()=>fixture.read())).record,armed);
    if(interrupt==="close")await a.evaluate(()=>fixture.reopen());
   }
   complete=await race(observe);
   expectedObserved={1:{baseline:before,after,estimatedCost:null}};
   const mixed=JSON.parse(val(complete,"training-session-review"));
   assert.deepEqual(mixed.completed,{0:started+100,1:null});
   assert.deepEqual(mixed.observedConfirmations,expectedObserved);
   assert.deepEqual(mixed.manualConfirmations,expectedManual);assert.equal(mixed.lastConfirmed,after.sample.refillAt);
  }else{
   const next={kind:"confirm",started,index:1,action:actions[1],at:started+10100,estimatedCost:null},review=await a.evaluate(()=>fixture.review());
   const out=await a.evaluate(args=>fixture.lifecycle(args),{review,decision:next,interrupt:"completed-epoch"});
   assert.equal(out.status,"committed");assert.equal(out.current,false);
   await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review,decision:next}),/epoch/);
   complete=(await b.evaluate(()=>fixture.read())).record;
   expectedManual[1]={at:started+10100,estimatedCost:null};
  }
  assert.equal(complete.generation,schedulerMode?7:replanMode?6:observedMode||checkpointMode?5:4);assert.equal(JSON.parse(val(complete,"training-session-review")).index,checkpointMode||schedulerMode?3:2);
  const retirement=await b.evaluate(()=>fixture.review());
  assert.equal((await b.evaluate(review=>fixture.retire({review}),retirement)).status,"committed");
  const final=(await a.evaluate(()=>fixture.ordinaryRead())).record;check(complete,final,false);
  assert.equal(final.generation,schedulerMode?8:replanMode?7:observedMode||checkpointMode?6:5);
  const archived=JSON.parse(JSON.parse(val(final,"training-cycle-history"))[0].retirement.sessionRaw);
  assert.deepEqual(archived.manualConfirmations,expectedManual);
  assert.deepEqual(archived.observedConfirmations,expectedObserved);
  assert.deepEqual(archived.planChanges,expectedChanges);
  assert.deepEqual(archived.checkpointConfirmations,expectedCheckpoint);
  await b.evaluate(()=>fixture.reopen());assert.deepEqual((await b.evaluate(()=>fixture.ordinaryRead())).record,final);
  assert.equal((await a.evaluate(()=>fixture.otherOwner())).status,"absent");
 }finally{await Promise.all([a.close(),b.close()]);}
}
async function heldRecoveryScenario(context,origin,changed=false,resource=false){
 const name="torn-held-recovery:"+randomUUID(),id="999999913",a=await page(context,origin,name,id),b=await page(context,origin,name,id);
 try{
  const held=await a.evaluate(resource=>fixture.seed({held:true,resumable:true,heldResources:resource}),resource);
  const s=JSON.parse(val(held,"training-session-review")),stage=JSON.parse(held.trainingState.stageRaw);
  // Synthetic stage restore is one second before seed; all channel
  // timestamps must be subsequent to it, but not in the future.
  const stamp=Date.now()-(resource?3500:500);
  const sample={playerId:id,source:"API",statKey:s.statKey,sample:{at:stamp,barAt:stamp,cdAt:stamp+100,statAt:stamp+200,refillAt:stamp+300,energy:150,cap:150,happy:5000,maxHappy:5000,drug:0,booster:0,stat:1000,refillUsed:false}};
  assert.ok(stamp>stage.restoredAt);
  const decision={kind:"resume",started:s.started,index:s.index,at:stamp+400,reason:"Reviewed restored plan",attestedNoAdditionalActions:true,sample};
  if(changed){
   const state={energy:120,happy:4200,drug:50,booster:300,stat:1005};
   Object.assign(sample.sample,state);
   const next={...s.actions[1],at:0,end:0,energy:20,before:state,after:{...state,energy:100,stat:1025}};
   const start=Date.now()+600000;
   const policy={playerId:id,source:"API",sources:Object.fromEntries(["profile","travel","races","factionWars","gym","education","icons"].map(k=>[k,stamp])),homeReady:true,racingIdle:true,war:null,reservations:[{id:"trip",kind:"travel",start,end:start+60000}]};
   const incompatible=await a.evaluate(()=>fixture.review());
   await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review:incompatible,decision}),/remaining state/);
   Object.assign(decision,{kind:"resumeSchedule",remaining:[next],cycleSpend:null,policy});
  }
  await assert.rejects(()=>a.evaluate(()=>fixture.ordinaryRead()),/authoritative/i);
  for(const interrupt of ["hold","epoch","close"]){
   const review=await a.evaluate(()=>fixture.review());
   await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review,decision,interrupt}),/hold|epoch|closed|abort/i);
   assert.deepEqual((await b.evaluate(()=>fixture.read())).record,held);
   if(interrupt==="close")await a.evaluate(()=>fixture.reopen());
  }
  const [ar,br]=await Promise.all([a.evaluate(()=>fixture.review()),b.evaluate(()=>fixture.review())]);
  const out=await Promise.all([a.evaluate(args=>fixture.lifecycle(args),{review:ar,decision}),b.evaluate(args=>fixture.lifecycle(args),{review:br,decision})]);
  assert.deepEqual(out.map(x=>x.status).sort(),["committed","stale"]);
  assert.equal((await a.evaluate(args=>fixture.lifecycle(args),{review:ar,decision})).status,"stale");
  const released=(await b.evaluate(()=>fixture.read())).record,rs=JSON.parse(val(released,"training-session-review"));
  assert.equal(released.generation,2);assert.deepEqual(released.trainingState,{kind:"active",stageRaw:null});
  assert.equal(rs.heldRecovery.stageRaw,held.trainingState.stageRaw);
  assert.deepEqual(rs.actions,changed?decision.remaining:s.actions);assert.equal(rs.index,0);assert.deepEqual(rs.manualConfirmations,{});
  if(changed){
   assert.equal(rs.heldRecovery.mode,"scheduler");assert.equal(rs.deadline,decision.policy.reservations[0].start);
   assert.deepEqual(rs.planChanges[0].before.remaining,s.actions);
   assert.deepEqual(rs.planChanges[0].scheduler.policy,decision.policy);
   assert.equal(rs.confirmedSpend,0);assert.equal(rs.cycleSpend,null);
  }
  await a.evaluate(()=>fixture.reopen());assert.deepEqual((await a.evaluate(()=>fixture.read())).record,released);
  let nextSession=rs,nextRecord=released;
  if(resource){
   const stamp2=Date.now()-500,at=stamp2+400;
   const before={energy:150,happy:5000,drug:0,booster:0,stat:1000},after={...before,happy:5025,booster:1800};
   const candy={type:"candy",at:0,end:0,quantity:1,energy:null,before,after,reason:null};
   const fresh={...sample,sample:{...sample.sample,...before,at:stamp2,barAt:stamp2,cdAt:stamp2+100,statAt:stamp2+200,refillAt:stamp2+300}};
   const policy={playerId:id,source:"API",sources:Object.fromEntries(["profile","travel","races","factionWars","gym","education","icons"].map(k=>[k,stamp2])),homeReady:true,racingIdle:true,war:null,reservations:[]};
   const resources={playerId:id,source:"API",kind:"candy",sources:{inventory:stamp2,itemCatalog:stamp2,perks:stamp2},item:{id:1234,name:"Lollipop",category:"Candy",owned:5,happyGain:25},points:null,drugAllowed:null,reserveXanax:null,boosterCap:86400,unitSeconds:1800};
   const reviewDecision={kind:"schedule",started:s.started,index:0,at,reason:"Fresh resource review after held release",attestedNoAdditionalActions:true,remaining:[candy],cycleSpend:null,sample:fresh,policy,resources};
   for(const interrupt of ["hold","epoch","close"]){
    const reviewed=await a.evaluate(()=>fixture.review());
    await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review:reviewed,decision:reviewDecision,interrupt}),/hold|epoch|closed|abort/i);
    assert.deepEqual((await b.evaluate(()=>fixture.read())).record,released);
    if(interrupt==="close")await a.evaluate(()=>fixture.reopen());
   }
   const [ar2,br2]=await Promise.all([a.evaluate(()=>fixture.review()),b.evaluate(()=>fixture.review())]);
   const raced=await Promise.all([a.evaluate(args=>fixture.lifecycle(args),{review:ar2,decision:reviewDecision}),b.evaluate(args=>fixture.lifecycle(args),{review:br2,decision:reviewDecision})]);
   assert.deepEqual(raced.map(x=>x.status).sort(),["committed","stale"]);
   nextRecord=(await b.evaluate(()=>fixture.read())).record;nextSession=JSON.parse(val(nextRecord,"training-session-review"));
   assert.deepEqual(nextSession.heldRecovery,rs.heldRecovery);
   assert.deepEqual(nextSession.planChanges.at(-1).scheduler.savedBounds,{drugUntil:rs.drugUntil,boosterUntil:rs.boosterUntil});
   assert.deepEqual(nextSession.planChanges.at(-1).scheduler.resources,resources);
   await a.evaluate(()=>fixture.reopen());assert.deepEqual((await a.evaluate(()=>fixture.read())).record,nextRecord);
   const reviewed=await a.evaluate(()=>fixture.review());
   await assert.rejects(()=>a.evaluate(args=>fixture.lifecycle(args),{review:reviewed,decision:{kind:"confirm",started:s.started,index:0,action:candy,at:Date.now(),estimatedCost:100}}),/cost must remain unknown/);
  }
  const review=await a.evaluate(()=>fixture.review());
  const confirm={kind:"confirm",started:s.started,index:0,action:nextSession.actions[0],at:Date.now(),estimatedCost:changed||resource?null:100};
  assert.equal((await a.evaluate(args=>fixture.lifecycle(args),{review,decision:confirm})).status,"committed");
  const progressed=(await b.evaluate(()=>fixture.read())).record;
  assert.deepEqual(JSON.parse(val(progressed,"training-session-review")).heldRecovery,rs.heldRecovery);
  const retirement=await b.evaluate(()=>fixture.review());
  assert.equal((await b.evaluate(review=>fixture.retire({review}),retirement)).status,"committed");
  const final=(await a.evaluate(()=>fixture.ordinaryRead())).record;check(progressed,final,false);
  const archived=JSON.parse(JSON.parse(val(final,"training-cycle-history"))[0].retirement.sessionRaw);
  assert.equal(archived.heldRecovery.stageRaw,held.trainingState.stageRaw);
  if(changed||resource)assert.deepEqual(archived.planChanges,nextSession.planChanges);
  if(resource)assert.equal(archived.boosterUntil,confirm.at+(86400+1800)*1000);
 }finally{await Promise.all([a.close(),b.close()]);}
}
async function main(){
 const arg=process.argv[2]??"10",quota=arg==="--quota",uncertainMode=arg==="--uncertain-retirement",observedMode=arg==="--observed",replanMode=arg==="--replan",checkpointMode=arg==="--checkpoint",changedHeldMode=arg==="--changed-held",heldResourceMode=arg==="--held-resources",heldMode=arg==="--held-recovery"||changedHeldMode||heldResourceMode,unresolvedMode=arg==="--unresolved-resources",historicalResourceMode=arg==="--historical-resources",resourceMode=arg==="--resources"||historicalResourceMode||unresolvedMode,schedulerMode=arg==="--scheduler"||resourceMode,lifecycleMode=arg==="--lifecycle"||observedMode||replanMode||checkpointMode||heldMode||schedulerMode,trials=quota?1:(lifecycleMode||uncertainMode)?Number(process.argv[3]??"10"):Number(arg);
 assert.ok(Number.isInteger(trials)&&trials>=1&&trials<=100);
 let browser;
 try{
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const origin="http://127.0.0.1:"+server.address().port+"/";
  browser=await chromium.launch({channel:"chrome",ignoreDefaultArgs:["--no-sandbox"]});
  for(let i=0;i<trials;i++){
   const context=await browser.newContext();
   try{if(heldMode)await heldRecoveryScenario(context,origin,changedHeldMode,heldResourceMode);else if(lifecycleMode)await lifecycle(context,origin,observedMode,replanMode,checkpointMode,schedulerMode,resourceMode,historicalResourceMode,unresolvedMode);else if(uncertainMode){await scenario(context,origin,false,false,true);await scenario(context,origin,true,false,true);}else{await scenario(context,origin,false,quota);if(!quota)await scenario(context,origin,true);await completedEpoch(context,origin);}}
   finally{await context.close();}
   console.log("PASS "+(lifecycleMode?"lifecycle":"retirement")+" trial "+(i+1));
  }
  console.log("Chrome "+browser.version()+": "+trials+"/"+trials+(lifecycleMode?" lifecycle":" retirement")+" trials passed"+(quota?" (native quota override)":""));
 }finally{try{await browser?.close();}finally{await new Promise(resolve=>server.close(resolve));}}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
