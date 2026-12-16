"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const source=fs.readFileSync(path.join(__dirname,"..","crime-guide.js"),"utf8");
const body=source.slice(source.indexOf("  let trainingForecastCache=null"),source.indexOf("  function trainingRecommendationContext("));
const now=Date.UTC(2026,11,16,12),state={identity:{id:1},data:{cooldowns:{cooldowns:{booster_max:86400}}},fetchedAt:{bars:now,cooldowns:now,battlestats:now},errors:{},inventoryErrors:{},cachedSources:{}};
const context={now,prefs:{priority:"growth",risk:"medium",odRisk:"medium",weeklyBudget:1000000},budget:1000000,health:{penalty:0},options:{blockDrugs:false,excludeOwned:true,skipPrograms:false,deadline:null},activity:{blocked:false,statusBlocked:false,reason:null,war:null},session:null,recoveryHeld:false,inputs:{owner:1,energy:{current:150,maximum:150,observedAt:now,source:"API"},happy:{current:5000,maximum:5000,observedAt:now,source:"API"},drug:120,booster:1200,refillUsed:false,points:30,wallet:1000000,criticalIssues:[],sources:{battlestats:{status:"observed"}}}};
const doc={visibilityState:"visible",activeElement:null},view={isConnected:true,hidden:false,contains:()=>false};
let calls=0,refreshes=0,activeContext=context,stored={},plan={program:{generatedAt:now,cycleExecution:[{type:"train",at:90}]}};
const runtime=new Function("tornGuideApi","localStorage","tornStatPlanner","actionable","document","liveOptimizationContext","tornRoadmap","refreshActivityView",
 "let recoveryBusy=false;"+body+"\nreturn {trainingForecastKey,forecastExpiry,forecastReusable,liveForecast,checkForecastReassessment,clear:()=>{trainingForecastCache=null;lastForecastCheckAt=0;}};")({state},{getItem:k=>stored[k]??null},{homeTrainingAdvice:()=>{calls++;return plan}},x=>x.type!=="wait",doc,()=>activeContext,{preferences:()=>context.prefs},()=>{refreshes++});
const key=(c=context,s=state)=>runtime.trainingForecastKey(c,s,k=>stored[k]??null);
const clone=(c=context)=>JSON.parse(JSON.stringify(c));
const base=key();
let x=clone();x.now+=1000;x.inputs.drug=119;x.inputs.booster=1199;assert.equal(key(x),base);
for(const mutate of [
 x=>x.inputs.energy.current=145,x=>x.inputs.happy.current=4900,x=>x.inputs.drug=0,x=>x.inputs.booster=0,
 x=>x.inputs.refillUsed=true,x=>x.inputs.points=0,x=>x.budget=500000,x=>x.prefs.risk="low",
 x=>x.options.blockDrugs=true,x=>x.options.deadline=now+3600000,x=>x.activity.war={phase:"stacking"},
 x=>x.recoveryHeld=true,x=>x.inputs.criticalIssues.push("stale"),x=>x.inputs.sources.battlestats.status="stale",
 x=>x.session={started:now,index:1},x=>x.inputs.owner=2]){
 const v=clone();mutate(v);assert.notEqual(key(v),base);
}
for(const mutate of [s=>s.fetchedAt.bars++,s=>s.fetchedAt["inventory:Candy"]=now,s=>s.inventoryErrors.Drug="failed",s=>s.cachedSources.bars=true,s=>s.bridge={playerId:1,timestamp:now+1,fields:["energy"]}]){
 const v=JSON.parse(JSON.stringify(state));mutate(v);assert.notEqual(key(context,v),base);
}
stored["torn-city-guide:build:1"]="new build";assert.notEqual(key(),base);stored={};
x=clone();x.activity.blocked=true;x.options.deadline=now;const blocked=key(x);x.options.deadline=now+1000;assert.equal(key(x),blocked);
assert.equal(runtime.forecastExpiry(plan,now),now+90000);
assert.equal(runtime.forecastExpiry({program:{generatedAt:now,cycleExecution:[{type:"train",at:0}]}},now),now+120000);
assert.equal(runtime.liveForecast(context),plan);assert.equal(calls,1);
x=clone();x.now+=1000;assert.equal(runtime.liveForecast(x),plan);assert.equal(calls,1);
runtime.liveForecast(x,{reviewOnly:true});assert.equal(calls,2);
runtime.liveForecast(x);assert.equal(calls,2);
x.inputs.energy.current=100;runtime.liveForecast(x);assert.equal(calls,3);
runtime.clear();runtime.liveForecast(context);assert.equal(calls,4);
activeContext=clone();activeContext.now=now+5000;
assert.equal(runtime.checkForecastReassessment(view,"home",now+5000),false);assert.equal(refreshes,0);
activeContext.inputs.drug=0;assert.equal(runtime.checkForecastReassessment(view,"home",now+6000),false);
assert.equal(runtime.checkForecastReassessment(view,"home",now+10000),true);assert.equal(refreshes,1);
activeContext.session={started:now,index:0};assert.equal(runtime.checkForecastReassessment(view,"home",now+15000),false);
activeContext.session=null;doc.visibilityState="hidden";assert.equal(runtime.checkForecastReassessment(view,"home",now+20000),false);
doc.visibilityState="visible";assert.equal(runtime.checkForecastReassessment(view,"stats",now+20000),false);
state.loading=true;assert.equal(runtime.checkForecastReassessment(view,"home",now+20000),false);state.loading=false;
activeContext=clone();activeContext.now=now+90000;assert.equal(runtime.checkForecastReassessment(view,"calendar",now+90000),true);
assert.ok(source.includes("const plan=liveForecast(context,{reviewOnly});"));
assert.ok(source.includes("checkForecastReassessment(view,route);"));
console.log("Forecast source revisions, readiness, budgets, account and preferences, expiry, cache hits, protected sessions and Home/Calendar invalidation passed.");
