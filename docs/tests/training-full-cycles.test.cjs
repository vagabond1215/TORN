"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const read=name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8");
const bookSource=require("./helpers/training-book-source.cjs")(read);
const source=read("stats-sequencer.js").replace("return {render,wire,simulate,weeklyPrograms,","return {projectCycles,mixedProjection,comparisonLog,comparisonWaitLabel,setContext:c=>ctx=c,render,wire,simulate,weeklyPrograms,");
const now=Date.UTC(2026,10,30,12),H=3600;
const state={identity:{id:1},data:{profile:{donator_status:"Donator"},itemCatalog:{items:[{id:1,name:"Xanax",market_value:900},{id:2,name:"Ecstasy",market_value:50},{id:3,name:"Erotic DVD",market_value:4000},{id:4,name:"Birthday Cupcake",market_value:20}]},pointsCatalog:{pointsmarket:[{cost:30}]},bars:{bars:{energy:{current:150,maximum:150},happy:{current:5000,maximum:5000}}},cooldowns:{cooldowns:{drug:0,booster:0}},refills:{refills:{energy_refill_used:false}}},inventory:{Candy:[{name:"Birthday Cupcake",amount:60}],Drug:[],Booster:[]},inventoryErrors:{},errors:{},fetchedAt:{bars:now,cooldowns:now,refills:now}};
const api={state},store={getItem:()=>null,setItem:()=>{}};
const plan=new Function("tornGuideApi","localStorage","payload",bookSource+"\n"+source+"\nreturn tornTrainSequence;")(api,store,(name,field)=>state.data[name]?.[field]??state.data[name]);
const ctx={state:{statValues:{strength:207669},compareStat:"strength",currentEnergy:150,maxEnergy:150,happy:5000,maxHappy:5000},gym:{energy:10,strength:7.3},effectsFor:()=>({multiplier:1}),trainBlock:(stat,happy,energy)=>({stat:stat+Math.floor(energy/10)*(10+happy/1000),happy:Math.max(0,happy-Math.floor(energy/2)),used:Math.floor(energy/10)*10})};
plan.setContext(ctx);plan.settings.tornClockMin=720;plan.settings.resetAfterSec=900;plan.settings.startDrugMin=0;plan.settings.startBoosterMin=0;
const jump=plan.projectCycles("jump",Infinity,{end:63*H,continuous:true,partialBudget:1e7});
assert.ok(jump.segments.length>0&&jump.partialSegment?.comparisonOnly);
assert.equal(jump.elapsed,63*H);
const tail=jump.log.slice(jump.partialSegment.logStart);
assert.ok(tail.every(x=>["xanax","train","wait","autoWait","happyReset"].includes(x.type)));
assert.ok(tail.some(x=>x.type==="train"));
for(const k of ["ecstasy","dvd","candy","refill","externalHappy"])assert.equal(jump.partialSegment.costs[k],0);
for(const [i,e] of tail.entries())if(e.type==="xanax"){assert.equal(e.start.drug,0);assert.equal(tail[i+1].type,"train");assert.equal(tail[i+1].start.time,e.start.time);}
const short=plan.projectCycles("jump",Infinity,{end:2*H,continuous:true,partialBudget:0});
assert.equal(short.segments.length,0);assert.equal(short.costs.xanax,0);assert.equal(short.costs.dvd,0);
assert.ok(short.log.every(x=>["train","wait","autoWait","happyReset"].includes(x.type)));
const live=plan.mixedProjection(["jump"],2*H,{fullCyclesOnly:true,respectOffset:false,repeatLast:true});
assert.equal(live.segments.length,0);assert.equal(live.log.length,0);assert.equal(live.used,0);assert.equal(live.firstCycle,null);assert.equal(live.partialSegment,null);assert.ok(Object.values(live.costs).every(x=>x===0));
const complete=plan.mixedProjection(["jump","jump"],35*H,{fullCyclesOnly:true,respectOffset:false});
assert.equal(complete.segments.length,1);assert.equal(complete.partialSegment,null);assert.equal(complete.elapsed,complete.segments[0].at);
assert.equal(complete.log.length,complete.firstCycle.log.length);assert.equal(complete.costs.xanax,complete.firstCycle.costs.xanax);
const waits=[{type:"wait",reason:"Drug cooldown",start:{time:0},end:{time:100}},{type:"autoWait",reason:"Happiness reset",start:{time:100},end:{time:135}},{type:"train",start:{time:135},end:{time:135}}];
const combined=plan.comparisonLog(waits);
assert.equal(combined.length,2);assert.equal(combined[0].step.end.time,135);assert.equal(waits[0].end.time,100);
assert.ok(plan.comparisonWaitLabel(combined[0].step).includes("Drug cooldown + Happiness reset"));
assert.equal(plan.comparisonLog(waits,[1]).length,3);
const inputs={now,owner:1,energy:{current:150,maximum:150,interval:600,step:5,nextTick:600},happy:{current:5000,maximum:5000},drug:0,booster:0,refillUsed:false};
const program=plan.weeklyPrograms(ctx,0,"low",{liveInputs:inputs,naturalOnly:true,deadline:now+2*H*1000})[0];
assert.ok(program);assert.equal(program.sequence.length,1);assert.equal(program.sequence[0].id,"natural");assert.equal(program.used,150);assert.equal(program.forecastSeconds,0);assert.ok(program.sequence.every(x=>!x.partial));assert.equal(program.execution.length,program.cycleExecution.length);
assert.equal(program.calendarCycles.length,program.execution.length);
console.log("Comparison-only natural/Xanax tail, full-cycle rollback, budget, cooldown, wait grouping and live program separation passed.");

// A full initial bar is a zero-time completed NAT cycle, not a reason to
// discard the regenerated Energy available at the comparison endpoint.
const immediate=plan.projectCycles("natural",Infinity,{end:2*H,continuous:true,liveStart:true,partialBudget:0});
assert.equal(immediate.segments.length,1);assert.equal(immediate.segments[0].at,0);assert.equal(immediate.elapsed,2*H);assert.equal(immediate.used,210);assert.ok(immediate.partialSegment?.comparisonOnly);assert.equal(immediate.costs.xanax,0);
console.log("Immediate full natural cycle retains comparison-only endpoint Energy.");
