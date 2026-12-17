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
const modules=["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store","account-training-retirement"];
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
   seed:async({held=false,many=false}={})=>{
    const now=Date.now(),started=now-60000,initial={energy:150,happy:5000,drug:0,booster:0,stat:1000};
    const boosted={...initial,energy:400,drug:1000};
    const train=(at)=>({type:"train",at,end:at,quantity:1,energy:10,before:boosted,after:{...boosted,energy:390,stat:1010},reason:null});
    const actions=[{type:"xanax",at:0,end:0,quantity:1,energy:null,before:initial,after:boosted,reason:null},...Array.from({length:many?399:1},(_,i)=>train(i+1))];
    const index=many?actions.length:1,completed=Object.fromEntries(Array.from({length:index},(_,i)=>[i,held?null:started+100+i]));
    const session={version:1,label:"Maximum Energy",source:"optimal-budget",stat:"Strength",statKey:"strength",budget:900,excludeOwned:true,confirmedSpend:held?0:100,periods:[1,7,28].map(days=>({days,gain:null,value:null,energy:null,costs:null})),drugRisk:true,started,index,actions,cycleSpend:held?null:900,notBefore:0,completed,timing:{xanaxCD:1000,ecstasyCD:1000,boosterCap:86400,candyCD:100,dvdCD:100},gym:{name:"Gym",energy:10},maxEnergy:150,...(held?{recovered:{0:true}}:{lastConfirmed:started+100+index-1})};
    if(!tornTrainingRecovery.validSession(session))throw Error("Invalid synthetic session");
    const trainingState={kind:held?"held":"active",stageRaw:held?tornTrainingRecovery.stageValue(id,session,now-2000,now-1000):null};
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
   review:async()=>{const captured=epoch;return {record:(await db.readTrainingRetirement(id,lease())).record,epoch:captured};},
   read:()=>db.readTrainingRetirement(id,lease()),
   ordinaryRead:()=>db.read(id,lease()),
   otherOwner:()=>db.readTrainingRetirement("999999914",lease()),
   rotate:()=>{epoch++;db.abortPending();},
   retire:async({review,interrupt=null})=>{
    let evidence={playerId:id,record:review.record,journalPending:false};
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
    try{return await db.retireTraining(id,evidence,true,()=>evidence,guard);}
    finally{IDBObjectStore.prototype.put=original;IDBDatabase.prototype.transaction=transaction;}
   },
   reopen:async()=>{db.close();db=await tornAccountTransactionStore.open({name});}
  };
 },{name,id});
 return tab;
}
const val=(r,s)=>r.bundle.records.find(x=>x.section===s)?.value;
function check(before,after,held){
 assert.equal(after.generation,before.generation+1);assert.equal(after.trainingState,undefined);
 assert.equal(val(after,"training-session-review"),undefined);assert.ok(after.bundle.markers.includes("training-session-review"));
 const s=JSON.parse(val(before,"training-session-review")),archive=JSON.parse(val(after,"training-cycle-history"));
 assert.equal(archive.length,1);assert.deepEqual(archive[0].confirmed,s.actions.slice(0,s.index));assert.deepEqual(archive[0].completed,s.completed);
 assert.equal(archive[0].retirement.sessionRaw,val(before,"training-session-review"));assert.equal(archive[0].retirement.stageRaw,before.trainingState.stageRaw);
 assert.equal(archive[0].reservedSpend,s.cycleSpend);assert.equal(archive[0].confirmedSpend,s.confirmedSpend);
 assert.equal(val(after,"activity-spend"),val(before,"activity-spend"));assert.equal(val(after,"notes:gym"),val(before,"notes:gym"));
 assert.equal(after.bundle.lineageRaw,before.bundle.lineageRaw);
 const ledger=JSON.parse(val(before,"training-spend-estimates"));
 if(held)assert.equal(val(after,"training-spend-estimates"),val(before,"training-spend-estimates"));
 else assert.deepEqual(JSON.parse(val(after,"training-spend-estimates")),[...ledger,{started:s.started,at:archive[0].ended,cost:900}]);
 const prior=JSON.parse(before.bundle.manifestRaw).entries,next=JSON.parse(after.bundle.manifestRaw).entries;
 for(const e of prior){
  const n=next.find(x=>x.section===e.section);
  if(e.section==="training-session-review"||!held&&e.section==="training-spend-estimates")assert.equal(n.ancestors[0],e.revision);
  else assert.deepEqual(n,e);
 }
 assert.equal(next.find(x=>x.section==="training-session-review").digest,null);
}
async function scenario(context,origin,held,quota=false){
 const name="torn-retirement-fixture:"+randomUUID(),id="999999913",a=await page(context,origin,name,id),b=await page(context,origin,name,id);
 try{
  const before=await a.evaluate(({held,quota})=>fixture.seed({held,many:quota}),{held,quota});
  await assert.rejects(()=>a.evaluate(()=>fixture.ordinaryRead()),/authoritative/);
  assert.equal((await b.evaluate(()=>fixture.otherOwner())).status,"absent");
  const first=await a.evaluate(()=>fixture.review());
  for(const interrupt of ["hold","epoch","close"]){
   const review=await a.evaluate(()=>fixture.review());
   await assert.rejects(()=>a.evaluate(args=>fixture.retire(args),{review,interrupt}),/hold|epoch|closed|abort/i);
   assert.deepEqual((await b.evaluate(()=>fixture.read())).record,before);
   if(interrupt==="close")await a.evaluate(()=>fixture.reopen());
  }
  // Same-owner reconnect cannot reauthorize a previously captured review.
  await assert.rejects(()=>a.evaluate(review=>fixture.retire({review}),first),/epoch/);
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
  const out=await Promise.all([a.evaluate(review=>fixture.retire({review}),ar),b.evaluate(review=>fixture.retire({review}),br)]);
  assert.deepEqual(out.map(x=>x.status).sort(),["committed","stale"]);assert.equal(out.find(x=>x.status==="committed").estimateAdded,!held);
  const final=(await a.evaluate(()=>fixture.ordinaryRead())).record;check(before,final,held);
  assert.deepEqual((await b.evaluate(()=>fixture.ordinaryRead())).record,final);
  assert.equal((await a.evaluate(review=>fixture.retire({review}),ar)).status,"stale");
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
async function main(){
 const arg=process.argv[2]??"10",quota=arg==="--quota",trials=quota?1:Number(arg);
 assert.ok(Number.isInteger(trials)&&trials>=1&&trials<=100);
 let browser;
 try{
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const origin="http://127.0.0.1:"+server.address().port+"/";
  browser=await chromium.launch({channel:"chrome",ignoreDefaultArgs:["--no-sandbox"]});
  for(let i=0;i<trials;i++){
   const context=await browser.newContext();
   try{await scenario(context,origin,false,quota);if(!quota)await scenario(context,origin,true);await completedEpoch(context,origin);}
   finally{await context.close();}
   console.log("PASS retirement trial "+(i+1));
  }
  console.log("Chrome "+browser.version()+": "+trials+"/"+trials+" retirement trials passed"+(quota?" (native quota override)":""));
 }finally{try{await browser?.close();}finally{await new Promise(resolve=>server.close(resolve));}}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
