"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=name=>fs.readFileSync(path.join(__dirname,"..",name+".js"),"utf8");
const {r,l,tx}=new Function(["training-recovery","account-storage","account-revisions","account-calendar-lineage",
  "account-transaction-store","account-expense-transaction"].map(read).join("\n")+
  "\nreturn {r:tornAccountRevisions,l:tornCalendarLineage,tx:tornExpenseTransaction};")();
const id="123",at=Date.now()-1000,manual="activity-spend",training="training-spend-estimates";
const entry={id:"manual-war",at,kind:"war",cost:50,source:"Manual confirmation"};
const estimate={started:at-5000,at,action:"candy",cost:750,source:"Manual action estimate"};
const yes=()=>true;
async function context(){
  const records=[{section:manual,value:"[]"},{section:"calendar-events",value:"[]"}];
  const snap={records,omitted:[]},manifest=await r.observe(r.empty(id),snap,id);
  const lineage=await l.initialize({...snap,manifest},id);
  const bundle={...snap,manifestRaw:JSON.stringify(manifest),lineageRaw:JSON.stringify(lineage),markers:[]};
  return {playerId:id,record:{playerId:id,version:1,generation:1,bundle},entry,
    activeTraining:false,heldTraining:false,journalPending:false};
}
async function run(){
  const c=await context();
  const prepare=(ctx,section=manual,approved=true,guard=yes)=>tx.prepare(id,ctx,approved,()=>ctx,guard,section);
  await assert.rejects(()=>prepare(c,manual,false),/review/);
  await assert.rejects(()=>prepare(c,manual,true,()=>false),/epoch/);
  await assert.rejects(()=>prepare({...c,playerId:"124"}),/owner/);
  await assert.rejects(()=>prepare({...c,entry:{...entry,cost:-5}}),/invalid section/);
  await assert.rejects(()=>prepare({...c,record:{...c.record,generation:Number.MAX_SAFE_INTEGER}}),/exhausted/);
  await assert.rejects(()=>prepare({...c,entry:{...entry,kind:"rehab",id:"rehab-api",source:"API counter delta"}}),/Manual/);
  for(const k of ["activeTraining","heldTraining","journalPending"])await assert.rejects(()=>prepare({...c,[k]:true}),/hold/);
  const first=await prepare(c);
  assert.equal(first.after.generation,2);
  assert.equal(first.after.bundle.lineageRaw,c.record.bundle.lineageRaw);
  assert.equal(first.before.bundle.records[0].value,"[]");
  c.entry={...entry,cost:60};
  assert.throws(first.assertCurrent,/context changed/);
  await assert.rejects(()=>prepare({...c,record:first.after}),/already recorded/);
  const next={...c,record:first.after,entry:estimate};
  const second=await prepare(next,training);
  assert.equal(second.after.generation,3);
  for(const [section,row] of [[training,estimate],[manual,entry]]){
    assert.deepEqual(JSON.parse(second.after.bundle.records.find(x=>x.section===section).value),[row]);
  }
  const replay={...next,record:second.after};
  await assert.rejects(()=>prepare(replay,training),/Duplicate/);
  await assert.rejects(()=>prepare({...replay,entry:{...estimate,started:at-1000}},training),/overlapping/);
  await assert.rejects(()=>prepare({...next,entry:{...estimate,source:"Observed action estimate"}},training),/Manual/);
  await assert.rejects(()=>prepare({...next,entry:{...estimate,started:at}},training),/Manual/);
  console.log("PASS reviewed expense and estimate policy, retention, stale context, duplicate and hold checks.");
}
run().catch(error=>{console.error(error);process.exitCode=1;});
