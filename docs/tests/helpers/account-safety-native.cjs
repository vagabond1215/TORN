"use strict";
// Additional independent stages for manual/account-transaction-tabs.cjs.
// Only the disposable loopback origin is used. No real data or credentials.
const assert=require("node:assert/strict");
const {randomUUID}=require("node:crypto");
const day=86400000, id="999999920";
const section=(record,key)=>record.bundle.records.find(r=>r.section===key)?.value;
const rev=(record,key)=>JSON.parse(record.bundle.manifestRaw).entries.find(x=>x.section===key);
const event=(key,kind="personal",blocking=false)=>({id:key,kind,title:key,start:Date.now()+60000,end:Date.now()+120000,blocking,source:"manual"});
const add=e=>({kind:"add",id:e.id,before:null,after:e});
const edit=(e,next)=>({kind:"edit",id:e.id,before:e,after:next});
const remove=e=>({kind:"remove",id:e.id,before:e,after:null});
const expense=(i,at)=>({id:"manual-"+i,kind:"war",at,cost:200+i,source:"Manual confirmation"});
const estimate=(at,action="candy")=>({started:at-30000,at,action,cost:550,source:"Manual action estimate"});

async function setup(tab,origin,loadPage,name){
  await loadPage(tab,origin);
  await tab.evaluate(async name=>{
    const a=tornAccountStorage,r=tornAccountRevisions,g=tornAccountTransactionStore;
    const db=await g.open({name}),p="torn-city-guide:";
    let current=true;
    const guard=()=>current;
    window.safety={
      db,guard,
      async seed({id,rows,at}){
        // Exercise actual, account-scoped localStorage, including a receipt
        // older than each spending view and a Review and replan archive.
        const receipt={started:at-100*86400000,at:at-99*86400000,cost:10,action:"xanax",source:"Observed action estimate"};
        const state={energy:100,happy:1000,drug:0,booster:0,stat:100};
        const step={type:"xanax",at:0,end:0,quantity:1,energy:null,reason:null,before:state,after:{...state,energy:350,drug:25200}};
        const archive={started:at-600000,ended:at-500000,reason:"Energy review",label:"Maximum Energy",confirmed:[step],
          completed:{0:at-550000},confirmedSpend:850000,reservedSpend:850000};
        for(const [key,value] of Object.entries({
          "activity-events":rows,"training-spend":[receipt,{started:archive.started,at:archive.ended,cost:850000}],
          "activity-training-history":[archive],
          "activity-spend-ledger":[{id:"manual-prior",kind:"war",at:at-100*86400000,cost:50,source:"Manual confirmation"}]
        }))localStorage.setItem(p+key+":"+id,JSON.stringify(value));
        localStorage.setItem(p+"v1:profile:"+id+":notes:gym","original");
        const snap=a.snapshot(localStorage,id);
        const manifest=await r.observe(r.empty(id),snap,id);
        localStorage.setItem(r.key(id),JSON.stringify(manifest));
        localStorage.setItem(p+"calendar-lineage:v1:"+id,JSON.stringify(await tornCalendarLineage.initialize({...snap,manifest},id)));
        return g.reviewLegacy(localStorage,id,guard);
      },
      async apply({record,mode,change,interrupt,hold,approved=true}){
        const id=record.playerId;
        let c={playerId:id,record,activeTraining:false,heldTraining:false,journalPending:false,...(hold?{[hold]:true}:{})};
        const options={},read=()=>c;
        const original=IDBObjectStore.prototype,put=original.put,get=original.get;
        const tx=IDBDatabase.prototype.transaction;
        if(interrupt==="digest")options.digest=async raw=>{
          current=false;
          const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw));
          return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
        };
        if(interrupt==="complete")IDBDatabase.prototype.transaction=function(...args){
          const t=tx.apply(this,args);
          t.addEventListener("complete",()=>{current=false},{once:true});return t;
        };
        if(interrupt==="get"||interrupt==="put"||interrupt==="hold"){
          const op=interrupt==="get"?"get":"put",method=original[op];
          original[op]=function(...args){
            const req=method.apply(this,args);
            req.addEventListener("success",()=>{
              if(interrupt==="hold")c={...c,heldTraining:true};
              else current=false;
            },{once:true});
            return req;
          };
        }
        try{
          if(mode==="training"||mode==="expense"){
            c.entry=change;
            return await db[mode==="training"?"appendTrainingEstimate":"appendManualSpend"](id,c,approved,read,guard);
          }
          if(mode==="rehab"){
            c.observation=change.evidence;
            return await db.completeRehab(id,c,change,approved,read,guard);
          }
          return await db[mode==="ordinary"?"mutateCalendar":"mutateOperationalCalendar"](id,c,change,approved,read,guard,options);
        }finally{
          original.put=put;original.get=get;IDBDatabase.prototype.transaction=tx;current=true;
        }
      }
    };
  },name);
}
const seed=(tab,owner=id,rows=[],at=Date.now())=>tab.evaluate(args=>safety.seed(args),{id:owner,rows,at});
const init=(tab,review)=>tab.evaluate(r=>safety.db.initialize(localStorage,r.playerId,r,true,safety.guard),review);
const read=(tab,owner=id)=>tab.evaluate(async id=>(await safety.db.read(id,safety.guard)).record,owner);
const apply=(tab,record,mode,change,extra={})=>tab.evaluate(args=>safety.apply(args),{record,mode,change,...extra});
const inspect=(tab,review)=>tab.evaluate(r=>safety.db.inspectCopy(localStorage,r.playerId,r,safety.guard),review);
const reject=(tab,record,mode,change,pattern,extra)=>assert.rejects(()=>apply(tab,record,mode,change,extra),pattern);

async function stress(a,b){
  const modes=["ordinary","operational","expense","training","rehab"];
  for(let i=0;i<100;i++){
    const at=Date.now()-1000,owner=String(Number(id)+i),mode=modes[i%5];
    const rehab={...event("rehab-"+i,"rehab",true),start:at-120000,end:at+60000,rehabBaseline:{count:5,cost:100000,at:at-180000}};
    const review=await seed(a,owner,mode==="rehab"?[rehab]:[],at);
    assert.equal((await init(a,review)).status,"committed");
    const prior=await read(b,owner);
    assert.deepEqual(prior.bundle,review.bundle);
    const change=mode==="ordinary"?add(event("personal-"+i)):
      mode==="operational"?add(event("war-"+i,"war",true)):
      mode==="training"?estimate(at):mode==="expense"?expense(i,at):
      {eventId:rehab.id,cost:250000,evidence:{playerId:owner,count:6,cost:350000,statsAt:at,profileAt:at,profileStatus:"okay"}};
    if(mode==="rehab"){
      // Adaptive early return lacks approved V6 attribution. Do not charge it.
      const early={...change,evidence:{...change.evidence,statsAt:at-150000,profileAt:at-150000}};
      assert.equal((await apply(a,prior,mode,early)).status,"review");
      assert.deepEqual(await read(b,owner),prior);
    }
    const alternative=mode==="ordinary"?add(event("alternate-"+i)):mode==="operational"?expense(i,at):change;
    const other=mode==="operational"?"expense":mode;
    const outcomes=await Promise.all([apply(a,prior,mode,change),apply(b,prior,other,alternative)]);
    assert.deepEqual(outcomes.map(x=>x.status).sort(),["committed","stale"]);
    const [left,right]=await Promise.all([read(a,owner),read(b,owner)]);
    assert.deepEqual(left,right);
    assert.equal(left.generation,2);
    const winner=outcomes[0].status==="committed"?mode:other;
    const selected=outcomes[0].status==="committed"?change:alternative;
    const changed=winner==="training"?["training-spend-estimates"]:winner==="expense"?["activity-spend"]:
      winner==="rehab"?["activity-spend","calendar-events"]:["calendar-events"];
    for(const row of prior.bundle.records){
      const key=row.section;
      if(changed.includes(key))assert.equal(rev(left,key).ancestors[0],rev(prior,key).revision);
      else{
        assert.equal(section(left,key),row.value);
        assert.deepEqual(rev(left,key),rev(prior,key));
      }
    }
    if(!changed.includes("calendar-events"))assert.equal(left.bundle.lineageRaw,prior.bundle.lineageRaw);
    if(winner==="rehab"){
      assert.equal(JSON.parse(section(left,"calendar-events"))[0].rehabCost,250000);
      const ledger=JSON.parse(section(left,"activity-spend"));
      assert.deepEqual(ledger,[...JSON.parse(section(prior,"activity-spend")),{id:"rehab-"+rehab.id,kind:"rehab",at,cost:250000,source:"API counter delta"}]);
      assert.equal((await apply(b,left,mode,change)).status,"review");
    }else if(winner==="expense"||winner==="training"){
      assert.deepEqual(JSON.parse(section(left,changed[0])),[...JSON.parse(section(prior,changed[0])),selected]);
      await reject(a,left,winner,selected,/already recorded|Duplicate/);
    }else assert.deepEqual(JSON.parse(section(left,"calendar-events")),[selected.after]);
    assert.deepEqual(await read(a,owner),left);
    if(i%10===9)console.log("PASS through round",i+1);
  }
  console.log("PASS 100 two-page races, 20 each ordinary, operational vs expense, manual expense, rolling estimate, rehab completion");
}

async function calendar(a,b,context,origin,withQuota){
  const review=await seed(a);
  assert.equal((await init(a,review)).status,"committed");
  let record=await read(b);
  const personal=event("personal"),war=event("war","war",true);
  await reject(a,record,"ordinary",add(war),/Protected/);
  await reject(a,record,"ordinary",add({...personal,blocking:true}),/Protected/);
  await reject(a,record,"operational",add(event("rehab","rehab",true)),/Protected/);
  await reject(a,record,"ordinary",add({...personal,id:"__proto__"}),/invalid section/);
  await reject(a,record,"ordinary",add(personal),/approval/,{approved:false});
  for(const hold of ["activeTraining","heldTraining","journalPending"]){
    await reject(a,record,"ordinary",add(personal),/hold/,{hold});
    await reject(a,record,"expense",expense(1,Date.now()),/hold/,{hold});
  }
  for(const interrupt of ["digest","get","put","hold"]){
    await reject(a,record,"ordinary",add(personal),/epoch|hold|aborted/i,{interrupt});
    if(interrupt!=="digest")await reject(a,record,"training",estimate(Date.now()),/epoch|hold|aborted/i,{interrupt});
    assert.deepEqual(await read(b),record);
  }
  assert.deepEqual(await a.evaluate(()=>safety.db.read("999999919",safety.guard)),{status:"absent",record:null,current:true});
  await withQuota(context,a,origin,1,async()=>{
    await reject(a,record,"ordinary",add(personal),/QuotaExceededError/i);
    await reject(a,record,"expense",expense(1,Date.now()),/QuotaExceededError/i);
  });
  assert.deepEqual(await read(b),record);
  for(const [mode,e] of [["ordinary",personal],["operational",war]]){
    const changed={...e,title:"updated"};
    for(const action of [add(e),edit(e,changed),remove(changed)]){
      const result=await apply(a,record,mode,action,{interrupt:"complete"});
      assert.equal(result.status,"committed");assert.equal(result.current,false);
      const next=await read(b);
      assert.equal(next.generation,record.generation+1);
      assert.equal(rev(next,"calendar-events").ancestors[0],rev(record,"calendar-events").revision);
      for(const row of record.bundle.records.filter(r=>r.section!=="calendar-events")){
        assert.equal(section(next,row.section),row.value);
        assert.deepEqual(rev(next,row.section),rev(record,row.section));
      }
      assert.deepEqual(JSON.parse(section(next,"calendar-events")),action.after?[action.after]:[]);
      if(action.kind==="remove"){
        const entry=r=>JSON.parse(r.bundle.lineageRaw).entries.find(x=>x.id===e.id);
        assert.deepEqual(entry(next),{id:e.id,digest:null,deletedFrom:entry(record).digest,deletedAtRevision:rev(next,"calendar-events").revision});
        await reject(a,next,mode,add(e),/cannot be reused/);
      }else if(action.kind==="add"){
        await reject(a,next,mode,edit(e,e),/invalid calendar mutation/i);
        await reject(a,next,mode,edit(changed,e),/changed/);
        await reject(a,next,"operational",edit(e,{...e,kind:"event"}),/invalid calendar mutation/i);
      }
      assert.deepEqual(await read(a),next);
      record=next;
    }
  }
  // A live old tab can still change localStorage. The IDB record must not follow it.
  await b.evaluate(id=>localStorage.setItem("torn-city-guide:activity-events:"+id,"[] "),id);
  await a.waitForFunction(id=>localStorage.getItem("torn-city-guide:activity-events:"+id)==="[] ",id);
  assert.equal((await inspect(a,review)).status,"legacy-diverged");
  assert.deepEqual(await read(a),record);
  console.log("PASS ordinary and operational changes, guards, tombstones, quota, completion epoch and old-tab drift");
  return record;
}

async function migration(a,b,origin,loadPage,name){
  // A real, pre-lineage localStorage account. Interrupt V8 after writing
  // the missing ledger and before writing lineage. Recovery must survive reload.
  const original=await a.evaluate(async id=>{
    const p="torn-city-guide:",store=localStorage,boot=tornPersistenceBootstrap;
    store.setItem(p+"activity-events:"+id,"[]");
    store.setItem(p+"v1:profile:"+id+":notes:gym","do not drop");
    await tornAccountRevisions.capture(store,id,()=>true);
    const initial=Object.entries(store).sort(),{review}=await boot.preview(store,id,()=>true);
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k===p+"calendar-lineage:v1:"+id)throw Error("Injected lineage write failure");
      return write.call(this,k,v);
    };
    try{await boot.apply(store,id,review,true,()=>true,navigator.locks);throw Error("Expected interruption");}
    catch(e){if(!e.message.includes("interrupted"))throw e;}
    finally{Storage.prototype.setItem=write;}
    return initial;
  },id);
  await a.reload();await setup(a,origin,loadPage,name);
  await assert.rejects(()=>a.evaluate(id=>tornAccountTransactionStore.reviewLegacy(localStorage,id,safety.guard),id),/journal pending/);
  const restored=await a.evaluate(async id=>{
    const d=tornRecoveryDispatch.create({bootstrap:tornPersistenceBootstrap});
    const info=d.inspect(localStorage,id);
    if(info.complete||info.version!==8||info.conflict)throw Error("Wrong interruption state");
    const recover=(mode,guard)=>d.recover(localStorage,id,info.raw,mode,true,guard,navigator.locks);
    for(const [mode,guard] of [["finish",()=>true],["rollback",()=>false]]){
      try{await recover(mode,guard);throw Error("Unexpected recovery");}
      catch(e){if(!/incomplete|Verified account/.test(e.message))throw e;}
    }
    await recover("rollback",safety.guard);
    return Object.entries(localStorage).sort();
  },id);
  assert.deepEqual(restored,original);
  const review=await a.evaluate(async id=>{
    const boot=tornPersistenceBootstrap,g=safety.guard;
    const {review}=await boot.preview(localStorage,id,g);
    await boot.apply(localStorage,id,review,true,g,navigator.locks);
    return tornAccountTransactionStore.reviewLegacy(localStorage,id,g);
  },id);
  assert.equal((await inspect(a,review)).status,"missing");
  // Inject visible source drift after add success, before IDB completion.
  await assert.rejects(()=>a.evaluate(async review=>{
    const add=IDBObjectStore.prototype.add,k="torn-city-guide:activity-events:"+review.playerId;
    IDBObjectStore.prototype.add=function(...args){
      const req=add.apply(this,args);
      req.addEventListener("success",()=>localStorage.setItem(k,"[] "),{once:true});return req;
    };
    try{await safety.db.initialize(localStorage,review.playerId,review,true,safety.guard);}
    finally{IDBObjectStore.prototype.add=add;localStorage.setItem(k,"[]");}
  },review),/source changed/);
  assert.deepEqual(await b.evaluate(id=>safety.db.read(id,safety.guard),id),{status:"absent",record:null,current:true});
  const snapshot=tab=>tab.evaluate(()=>Object.entries(localStorage).sort());
  const prior=await snapshot(a);
  for(const key of ["training-session:","training-session-review:v1:","restore-journal:v1:"]){
    await a.evaluate(k=>localStorage.setItem(k,"held"),"torn-city-guide:"+key+id);
    await assert.rejects(()=>init(a,review),/training|journal pending/i);
    await a.evaluate(k=>localStorage.removeItem(k),"torn-city-guide:"+key+id);
  }
  await b.waitForFunction(entries=>JSON.stringify(Object.entries(localStorage).sort())===JSON.stringify(entries),prior);
  const copies=await Promise.all([init(a,review),init(b,review)]);
  assert.deepEqual(copies.map(x=>x.status).sort(),["already-initialized","committed"]);
  assert.equal((await inspect(a,review)).status,"matched");
  // A different, valid generation-one proposal must never replace this copy.
  const alternate=await a.evaluate(async id=>{
    const note="torn-city-guide:v1:profile:"+id+":notes:gym";
    localStorage.setItem(note,"later legacy edit");
    await tornAccountRevisions.capture(localStorage,id,safety.guard);
    return tornAccountTransactionStore.reviewLegacy(localStorage,id,safety.guard);
  },id);
  assert.equal((await inspect(a,review)).status,"legacy-diverged");
  assert.equal((await inspect(a,alternate)).status,"copy-diverged");
  assert.equal((await init(a,alternate)).status,"stale");
  // Reset only the two simulated legacy edits in this disposable fixture.
  await a.evaluate(({id,prior})=>{
    for(const k of [tornAccountRevisions.key(id),"torn-city-guide:v1:profile:"+id+":notes:gym"])
      localStorage.setItem(k,new Map(prior).get(k));
  },{id,prior});
  assert.equal((await inspect(a,review)).status,"matched");
  const first=await read(b);
  assert.deepEqual(first.bundle,review.bundle);
  const at=Math.floor(Date.now()/day)*day-1000,refill=estimate(at,"refill");
  assert.equal((await apply(a,first,"training",refill)).status,"committed");
  const next=await read(b);
  await reject(a,next,"training",{...refill,cost:600},/Duplicate/);
  await reject(a,next,"training",{...refill,started:at-35000,at:at-500},/Duplicate/);
  await reject(a,next,"training",{...refill,started:at-90000,at:at-60000},/Duplicate/);
  await reject(a,next,"training",{...refill,source:"Observed action estimate"},/Manual/);
  await reject(a,next,"expense",{...expense(1,at),kind:"rehab",id:"rehab-id",source:"API counter delta"},/Manual/);
  assert.equal((await init(a,review)).status,"stale");
  assert.equal((await inspect(a,review)).status,"advanced");
  assert.deepEqual(await snapshot(a),prior);
  await b.reload();await setup(b,origin,loadPage,name);
  assert.deepEqual(await read(b),next);
  await b.evaluate(async record=>{
    const {records,manifestRaw,lineageRaw}=record.bundle,id=record.playerId;
    const backup=tornAccountBackup,codec=backup.createLineageCodec(tornCalendarLineage);
    const secret=crypto.randomUUID(),manifest=JSON.parse(manifestRaw),lineage=JSON.parse(lineageRaw);
    for(const version of [1,2,3]){
      const encrypted=version===3?await codec.encrypt(id,records,secret,Date.now(),manifest,lineage):
        await backup.encrypt(id,records,secret,Date.now(),version===2?manifest:null);
      if(JSON.parse(encrypted).version!==version)throw Error("Wrong backup format");
      const result=await codec.decrypt(encrypted,id,secret);
      if(JSON.stringify(result.records)!==JSON.stringify(records)||version>=2&&JSON.stringify(result.manifest)!==manifestRaw||
         version===3&&JSON.stringify(result.calendarLineage)!==lineageRaw)throw Error("Portable evidence changed");
      try{await codec.decrypt(encrypted,"999999919",secret);throw Error("Foreign backup accepted");}
      catch(e){if(!e.message.includes("different Torn account"))throw e;}
    }
  },next);
  assert.deepEqual(await snapshot(b),prior);
  assert.deepEqual(await read(a),next);
  const other="999999919",otherReview=await seed(b,other);
  assert.equal((await init(b,otherReview)).status,"committed");
  const otherBefore=await read(a,other);
  await assert.rejects(()=>b.evaluate(({id,otherReview})=>safety.db.initialize(localStorage,id,otherReview,true,safety.guard),
    {id,otherReview}),/owner-bound/);
  const otherCharge=expense(30,Date.now()-1000);
  assert.equal((await apply(b,otherBefore,"expense",otherCharge)).status,"committed");
  const otherAfter=await read(a,other);
  assert.deepEqual(JSON.parse(section(otherAfter,"activity-spend")),[...JSON.parse(section(otherBefore,"activity-spend")),otherCharge]);
  assert.deepEqual(await read(a),next);
  assert.deepEqual(await read(b),next);
  console.log("PASS V8 rollback, competing copies, drift abort, reload, duplicate refusal, two populated owners, encrypted V1/V2/V3 owner-bound round trips");
}

async function run(stage,context,origin,loadPage,withQuota){
  const name="torn-safety:"+randomUUID();
  const [a,b]=await Promise.all([context.newPage(),context.newPage()]);
  await Promise.all([a,b].map(t=>setup(t,origin,loadPage,name)));
  if(stage==="--stress")return stress(a,b);
  if(stage==="--migration")return migration(a,b,origin,loadPage,name);
  const record=await calendar(a,b,context,origin,withQuota);
  return {name,id,record};
}
async function upgrade(context,origin,loadPage,name){
  const a=await context.newPage(),b=await context.newPage();
  await Promise.all([a,b].map(t=>setup(t,origin,loadPage,name)));
  await b.evaluate(name=>new Promise((resolve,reject)=>{
    const request=indexedDB.open(name,2);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(Error("Version change blocked"));
    request.onsuccess=()=>{request.result.close();resolve();};
  }),name);
  for(const tab of [a,b])await assert.rejects(()=>read(tab),/closed/);
  console.log("PASS calendar account survives restart and versionchange closes both connections");
}
module.exports={run,upgrade};
