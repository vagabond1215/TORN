"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const source=fs.readFileSync(path.join(__dirname,"..","activity-scheduler.js"),"utf8"),now=Date.now()-60000,H=3600000;
function fixture({status="Okay",cached=false,count=11,profileAt=now,statsAt=now-1000,baselineAt=now-H,other=false,held=false,cost=2500000,started=false}={}){
 const state={identity:{id:1},data:{profile:{profile:{status:{state:status}}},rehabStats:{personalstats:{rehabs:count,rehabcost:cost}}},fetchedAt:{profile:profileAt,rehabStats:statsAt},errors:{},cachedSources:cached?{rehabStats:true}:{}};
 const storage=new Map(),store={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
 const sc=new Function("tornGuideApi","localStorage",source+"\nreturn tornActivityScheduler;")({state},store);
 const start=started?now-H/2:now+2*H,event={id:"rehab-future",kind:"rehab",title:"Reserved rehab",start,end:start+4*H,blocking:true,rehabBaseline:{at:baselineAt,count:10,cost:2250000}};
 assert.ok(sc.saveEvent({...event,...(held?{recoveryReview:true}:{})}));
 if(other)assert.ok(sc.saveEvent({...event,id:"rehab-other",start:start+5*H,end:start+9*H}));
 return {sc,state,event};
}
let {sc,event}=fixture();
assert.equal(sc.limits({now}).deadline,event.start);
const done=sc.reconcileRehab(now);assert.equal(done.cost,250000);assert.equal(done.event.start,now-1000);assert.equal(done.event.completedAt,now);assert.equal(done.event.blocking,false);
assert.equal(sc.limits({now}).deadline,null);assert.equal(sc.weeklySpend(now),250000);assert.equal(sc.reconcileRehab(now),null);
for(const opts of [{status:"Traveling"},{status:"Abroad"},{cached:true},{count:10},{profileAt:now-120000},{other:true},{held:true},{cost:2000000},{baselineAt:now}]){
 const {sc,event}=fixture(opts);assert.equal(sc.reconcileRehab(now),null);assert.equal(sc.limits({now}).deadline,event.start);assert.equal(sc.weeklySpend(now),0);
}
({sc}=fixture({started:true}));assert.equal(sc.reconcileRehab(now).cost,250000);assert.equal(sc.limits({now}).blocked,false);
console.log("Early rehab return, obsolete reservation release, accounting idempotence and evidence guards passed.");

// Separate API selections may arrive seconds apart in a single refresh.
({sc}=fixture({profileAt:now-2000}));assert.equal(sc.reconcileRehab(now).cost,250000);
const traveling=fixture({profileAt:now-2000});
traveling.state.data.travel={travel:{destination:"Torn",time_left:3600}};
traveling.state.fetchedAt.travel=now-500;
assert.equal(traveling.sc.reconcileRehab(now),null);
assert.equal(traveling.sc.limits({now}).deadline,traveling.event.start);
assert.equal(traveling.sc.weeklySpend(now),0);
