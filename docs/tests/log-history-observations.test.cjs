"use strict";
const assert=require("node:assert/strict"),r=require("../log-records.js"),c=require("../log-coverage.js"),a=require("../log-history-observations.js");
const id="1",at=Date.UTC(2026,11,6),DAY=86400000,yes=()=>true,copy=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 const apiRows=[
  {sourceId:"new",occurredAt:at+DAY,fields:{money:999}},
  {sourceId:"one",occurredAt:at,fields:{money:0}},
  {sourceId:"two",occurredAt:at-DAY,fields:{}},
  {sourceId:"old",occurredAt:at-2*DAY,fields:{money:200}}
 ].map(x=>({...x,schemaVersion:1,decoderVersion:1,playerId:id,source:"api-log",typeId:1,category:"Synthetic",title:"Unverified money label",observedAt:at+DAY}));
 const companionRows=[1,2].map(occurrence=>({schemaVersion:1,playerId:id,source:r.COMPANION,sourceId:"a".repeat(64)+":"+String(occurrence).padStart(4,"0"),occurredAt:at,text:"Synthetic observation",occurrence,observedAt:at}));
 companionRows.reverse();
 const cp={...c.create(id),revision:1,head:{id:"new",at:at+DAY},olderTail:{id:"old",at:at-2*DAY},olderState:"terminal",headCheckedAt:at+DAY,lastPageAt:at+DAY};
 const bytes=rows=>rows.reduce((n,row)=>n+2*JSON.stringify(row).length,0);
 let state={api:{playerId:id,source:"api-log",version:1,generation:1,count:apiRows.length,bytes:bytes(apiRows),checkpoint:cp,blocked:null},companion:{playerId:id,source:r.COMPANION,version:1,revision:1,count:2,bytes:bytes(companionRows)}};
 let reads=0,hook=null;
 const read=rows=>async()=>{reads++;if(hook)hook();return {records:copy(rows),after:null};};
 return {store:{reviewSources:async()=>copy(state),readPage:read(apiRows),readCompanionPage:read(companionRows)},state:()=>copy(state),reads:()=>reads,hook:fn=>hook=fn,change:fn=>fn(state)};
}
async function run(){
 const f=fixture(),before=f.state(),p=await a.prepare(f.store,id,before,true,yes,"2026-12-04","2026-12-06");
 assert.equal(p.status,"reviewed-observations");assert.equal(p.api.storedRecords,3);assert.equal(p.companion.storedRecords,2);
 assert.equal(p.api.actualActivityCount,null);assert.equal(p.uniqueActivityCount,null);assert.equal(p.financialTotal,null);
 assert.equal(p.api.coverage.complete,false);assert.ok(p.api.coverage.reasons.includes("reported-terminal-only"));
 assert.equal(p.api.types[0].storedRecords,3);assert.equal(Object.hasOwn(p.api.types[0],"money"),false);
 assert.equal(p.days.length,3);assert.equal(p.days[2].api.storedRecords,1);assert.equal(p.days[2].companion.storedRecords,2);
 assert.equal(p.days[0].companion.storedRecords,0);assert.equal(p.days[0].companion.actualActivityCount,null);
 assert.equal(p.days[0].companion.observationStatus,"no-stored-observations");
 assert.equal(p.companion.coverage.complete,false);assert.equal(p.evictionAllowed,false);
 assert.equal(JSON.stringify(f.state()),JSON.stringify(before));
 const empty=await a.prepare(f.store,id,before,true,yes,"2026-12-08","2026-12-08");
 assert.equal(empty.api.storedRecords,0);assert.equal(empty.api.oldestObservedAt,null);assert.equal(empty.api.actualActivityCount,null);
 assert.ok(empty.api.coverage.reasons.includes("after-last-head-check"));
 const blocked=fixture();blocked.change(s=>{s.api.blocked="Limit reached";s.api.checkpoint.gap="Missing anchor";});
 const b=await a.prepare(blocked.store,id,blocked.state(),true,yes,"2026-12-01","2026-12-06");
 assert.ok(b.api.coverage.reasons.includes("archive-blocked"));assert.ok(b.api.coverage.reasons.includes("known-gap"));assert.ok(b.api.coverage.reasons.includes("before-oldest-anchor"));
 assert.equal(b.api.storedRecords,3);
 const stale=fixture(),review=stale.state();stale.hook(()=>stale.change(s=>s.companion.revision++));
 await assert.rejects(()=>a.prepare(stale.store,id,review,true,yes,"2026-12-04","2026-12-06"),/Archive changed/);
 const cancel=fixture();let valid=true;cancel.hook(()=>valid=false);
 await assert.rejects(()=>a.prepare(cancel.store,id,cancel.state(),true,()=>valid,"2026-12-04","2026-12-06"),/authorization/i);
 const no=fixture();await assert.rejects(()=>a.prepare(no.store,id,no.state(),false,yes,"2026-12-04","2026-12-06"),/Explicit/);assert.equal(no.reads(),0);
 await assert.rejects(()=>a.prepare(no.store,"2",no.state(),true,yes,"2026-12-04","2026-12-06"),/Owner/);
 await assert.rejects(()=>a.prepare(no.store,id,no.state(),true,yes,"2026-02-30","2026-12-06"),/Invalid UTC/);
 await assert.rejects(()=>a.prepare(no.store,id,no.state(),true,yes,"2025-01-01","2026-12-06"),/366/);
 await assert.rejects(()=>a.prepare(no.store,id,no.state(),true,yes,"2026-12-07","2026-12-06"),/366/);
 assert.equal(a.range("2024-02-29","2024-03-01").days,2);
 assert.equal(a.range("2024-01-01","2024-12-31").days,366);
 console.log("History observation contract passed.");
}
module.exports=run;if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
