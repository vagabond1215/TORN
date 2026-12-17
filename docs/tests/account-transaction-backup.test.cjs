"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n+".js"),"utf8");
const {r,l,g,t,recovery,backup}=new Function(["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store","account-training-retirement","account-backup"].map(read).join("\n")+"\nreturn {r:tornAccountRevisions,l:tornCalendarLineage,g:tornAccountTransactionStore,t:tornTrainingRetirement,recovery:tornTrainingRecovery,backup:tornAccountBackup};")();
const id="123",now=Date.now(),started=now-60000,copy=x=>JSON.parse(JSON.stringify(x)),yes=()=>true;
function session({cost=900,index=1,confirmedSpend=100,held=false,free=false}={}){
 const before={energy:150,happy:5000,drug:0,booster:0,stat:1000};
 const after={...before,energy:400,drug:1000};
 const train={type:"train",at:10,end:10,quantity:1,energy:10,before:free?before:after,after:{...(free?before:after),energy:(free?150:400)-10,stat:1010},reason:null};
 const actions=free?[train]:[{type:"xanax",at:0,end:0,quantity:1,energy:null,before,after,reason:null},train];
 const completed=Object.fromEntries(Array.from({length:index},(_,i)=>[i,held?null:started+100+i]));
 return {version:1,label:free?"Natural training":"Maximum Energy",source:free?"natural":"optimal-budget",stat:"Strength",statKey:"strength",budget:900,excludeOwned:true,confirmedSpend,periods:[1,7,28].map(days=>({days,gain:null,value:null,energy:null,costs:null})),drugRisk:!free,started,index,actions,cycleSpend:cost,notBefore:0,completed,timing:{xanaxCD:1000,ecstasyCD:1000,boosterCap:86400,candyCD:100,dvdCD:100},gym:{name:"Gym",energy:10},maxEnergy:150,...(index?(held?{recovered:Object.fromEntries(Array.from({length:index},(_,i)=>[i,true]))}:{lastConfirmed:started+100+index-1}):{})};
}

const event={id:"keep",kind:"personal",title:"Private",start:now-60000,end:now+60000,blocking:false,source:"manual"};
const sess="training-session-review";
async function fixture(options={},kind="idle"){
 const records=[{section:"calendar-events",value:JSON.stringify([event,{...event,id:"deleted"}])},{section:"activity-spend",value:"[]"},{section:"notes:gym",value:"private notes"},{section:"inventory-reserve-targets",value:'{"version":1,"targets":[{"id":206,"purpose":"War","target":4}]}'}];
 const s=kind==="idle"?null:session({held:kind==="held",free:true,cost:0,confirmedSpend:0,index:0});
 if(s)records.push({section:sess,value:JSON.stringify(s)});
 records.sort((a,b)=>a.section.localeCompare(b.section));
 const omitted=[],manifest=await r.observe(r.empty(id),{records,omitted},id,options);
 const first={records,omitted,manifest},lineage=await l.initialize(first,id,options);
 const next=records.filter(x=>x.section!=="notes:gym").map(x=>x.section==="calendar-events"?{...x,value:JSON.stringify([event])}:x);
 const markers=["notes:gym"],m=await r.observe(manifest,{records:next,omitted,deleted:markers},id,options);
 const nextLineage=await l.advance(lineage,first,{records:next,omitted,manifest:m},id,["deleted"],options);
 const record={version:1,playerId:id,generation:7,bundle:{records:next,omitted,markers,manifestRaw:JSON.stringify(m),lineageRaw:JSON.stringify(nextLineage)}};
 if(s)record.trainingState={kind,stageRaw:kind==="held"?recovery.stageValue(id,s,now-1000,now):null};
 return record;
}
function fake(initial){
 let value=copy(initial),writes=0;
 const db={close(){},transaction(store,mode){
  if(mode!=="readonly")throw Error("Unexpected write");
  const tx={objectStore:()=>({get(){const req={result:value===null?undefined:copy(value)};Promise.resolve().then(()=>{req.onsuccess?.();tx.oncomplete?.();});return req;},put(){writes++;throw Error("Unexpected write");}}),abort(){Promise.resolve().then(()=>tx.onabort?.());}};
  return tx;
 }};
 return {indexedDB:{open(){const req={result:db};Promise.resolve().then(()=>req.onsuccess?.());return req;}},set:v=>value=copy(v),get writes(){return writes;}};
}
async function run(options={}){
 const idle=await fixture(options),active=await fixture(options,"active"),held=await fixture(options,"held");
 for(const record of [idle,active,held]){
  const verified=await g.verifyPortableRecord(record,id,options);
  assert.deepEqual(verified,record);assert.ok(verified!==record);
  assert.equal(JSON.parse(verified.bundle.lineageRaw).entries.find(x=>x.id==="deleted").digest,null);
  assert.equal(JSON.parse(verified.bundle.manifestRaw).entries.find(x=>x.section==="notes:gym").digest,null);
  assert.deepEqual(verified.bundle.markers,["notes:gym"]);
  const host=fake(record),conn=await g.open({indexedDB:host.indexedDB});
  assert.deepEqual(await conn.readPortableBackup(id,record,yes,options),{playerId:id,record});
  host.set({...record,generation:record.generation+1});
  await assert.rejects(()=>conn.readPortableBackup(id,record,yes,options),/changed/);
  assert.equal(host.writes,0);conn.close();
 }
 for(const [record,mutate,pattern] of [
  [idle,x=>x.playerId="456",/record/],[idle,x=>x.generation=0,/record/],[idle,x=>x.version=2,/record/],
  [idle,x=>x.bundle.omitted=["notes:gym"],/bundle/],[idle,x=>x.bundle.markers.push("focus"),/marker/],
  [idle,x=>x.bundle.records.find(y=>y.section==="activity-spend").value='[{"id":"manual-a","kind":"war","at":1,"cost":5,"source":"Manual confirmation"}]',/digest/],
  [idle,x=>{const m=JSON.parse(x.bundle.lineageRaw);m.entries=m.entries.filter(y=>y.id!=="keep");x.bundle.lineageRaw=JSON.stringify(m);},/digest mismatch/],
  [active,x=>delete x.trainingState,/training/],[active,x=>x.trainingState.stageRaw="{}",/recovery/],
  [held,x=>x.trainingState.stageRaw=null,/held/],[held,x=>x.trainingState.kind="active",/recovery/],
  [held,x=>{const stage=JSON.parse(x.trainingState.stageRaw);stage.playerId="456";x.trainingState.stageRaw=JSON.stringify(stage);},/recovered/],
  [held,x=>{const stage=JSON.parse(x.trainingState.stageRaw);stage.session.budget++;x.trainingState.stageRaw=JSON.stringify(stage);},/bytes differ/],
  [idle,x=>x.apiKey="secret",/record/]
 ]){const bad=copy(record);mutate(bad);await assert.rejects(()=>g.verifyPortableRecord(bad,id,options),pattern);}
 await assert.rejects(()=>g.verifyPortableRecord(null,id,options),/record/);
 const live=fake(idle),conn=await g.open({indexedDB:live.indexedDB});let current=true;
 await assert.rejects(()=>conn.readPortableBackup(id,idle,()=>current,{...options,digest:async v=>{current=false;return (options.digest??r.hash)(v);}}),/epoch/);
 assert.equal(live.writes,0);conn.close();
 const reviewed={playerId:id,record:active,journalPending:false};
 const retired=await t.prepare(id,reviewed,true,()=>reviewed,yes,options);
 assert.equal(retired.after.trainingState,undefined);assert.ok(retired.after.bundle.markers.includes(sess));
 const archival=JSON.parse(retired.after.bundle.records.find(x=>x.section==="training-cycle-history").value)[0];
 assert.equal(archival.retirement.sessionRaw,active.bundle.records.find(x=>x.section===sess).value);
 assert.deepEqual(await g.verifyPortableRecord(retired.after,id,options),retired.after);
 const codec=backup.createTransactionalCodec();assert.equal(typeof codec.encrypt,"function");assert.equal(typeof codec.decrypt,"function");
 console.log("PASS exact portable records, reviewed reads, held and retired provenance, tombstones and epoch.");
}
module.exports={run,fixture};
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
