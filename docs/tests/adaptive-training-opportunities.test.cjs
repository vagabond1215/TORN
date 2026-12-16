"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8");
const src=read("stats-sequencer.js"),crime=read("crime-guide.js");
const seq=new Function(src+"\nreturn tornTrainSequence;")();
for(const [id,types] of Object.entries({maxenergy:["xanax","candy","train"],prewarxanax:["xanax","train"],prewarrefill:["train","refill","train"],candytrain:["candy","train"]})){
 assert.deepEqual(seq.liveOpportunityActions(id).map(x=>x.type),types);
}
assert.equal(seq.liveOpportunityActions("jump"),null);
assert.equal(seq.steps.maxenergy.filter(x=>x.type==="xanax").length,2);
const mode=new Function("actionable",crime.slice(crime.indexOf("  function trainingExecutionMode("),crime.indexOf("  function energyPrepStatus("))+"\nreturn trainingExecutionMode;")(x=>["train","xanax","refill","candy","ecstasy","dvd","externalHappy"].includes(x.type));
const a=(type,at=0)=>({type,at,end:at,quantity:1,energy:type==="train"?150:null});
assert.equal(mode({id:"natural",cycleExecution:[a("train")]}),"continuous");
assert.equal(mode({id:"maxenergy",cycleExecution:[a("xanax"),a("candy"),a("train")]}),"batch");
assert.equal(mode({id:"maxenergy",cycleExecution:[a("xanax"),a("train"),a("xanax",25200),a("train",25200)]}),"structured");
assert.equal(mode({id:"prewarxanax",cycleExecution:[a("train"),a("xanax",25200),a("train",25200)]}),"structured");
assert.equal(mode({id:"jump",cycleExecution:[a("xanax"),a("dvd"),a("ecstasy"),a("train")]}),"structured");
assert.ok(read("training-recovery.js").includes('candytrain:"Candy Training"'));
assert.ok(crime.includes('trainingExecutionMode(trainingDraft.plan?.program)!=="continuous"'));
console.log("Adaptive opportunity template, execution mode, legacy plan and recovery wiring assertions passed.");

 // Run real live optimization with verified synthetic inventory and prices.
const helper=require("./helpers/training-book-source.cjs"),books=helper(read);
const now=Date.UTC(2026,11,16,12,1),state={identity:{id:1},
 data:{profile:{profile:{status:{state:"Okay"},donator_status:"Donator"}},battlestats:{battlestats:{strength:3000000}},gym:{gym:{id:1}},perks:{perks:{book:[]}},
 bars:{bars:{energy:{current:150,maximum:150},happy:{current:5000,maximum:5000}}},cooldowns:{cooldowns:{drug:3600,booster:86400}},refills:{refills:{energy_refill_used:true}},
 money:{money:{points:0,wallet:1000000}},itemCatalog:{items:[{id:1,name:"Xanax",market_value:900000},{id:2,name:"Birthday Cupcake",market_value:1000}]},pointsCatalog:{pointsmarket:[{cost:40000}]}},
 inventory:{Drug:[{id:1,name:"Xanax",amount:3}],Candy:[],Booster:[]},
 fetchedAt:Object.fromEntries(["profile","battlestats","gym","perks","bars","cooldowns","refills","money","itemCatalog","pointsCatalog","inventory:Drug","inventory:Candy","inventory:Booster"].map(k=>[k,now])),errors:{},inventoryErrors:{}};
const optimizer=new Function("tornGuideApi","localStorage","payload",books+"\n"+src+"\nreturn tornTrainSequence;")({state},{getItem:()=>null,setItem:()=>{}},(name,field)=>state.data[name]?.[field]??state.data[name]);
const project=(key,bar,at,time)=>({current:bar.current,maximum:bar.maximum,observedAt:at,at:time,interval:600,step:5,nextTick:600});
const ctx={state:{statValues:{strength:3000000},compareStat:"strength",currentEnergy:150,maxEnergy:150,happy:5000,maxHappy:5000},gym:{energy:10,strength:10},effectsFor:()=>({multiplier:1}),trainBlock:(stat,happy,energy)=>({stat:stat+Math.floor(energy/10)*(10+happy/1000),happy,used:Math.floor(energy/10)*10})};
function plan({energy,drug,refill,blockDrugs=false,candy=[]}){
 state.data.cooldowns.cooldowns.drug=drug;state.data.cooldowns.cooldowns.booster=candy.length?0:86400;
 state.data.bars.bars.energy.current=energy;state.data.refills.refills.energy_refill_used=refill;state.data.money.money.points=refill?0:30;
 state.inventory.Candy=candy;ctx.state.currentEnergy=energy;
 const live=optimizer.liveInputs(state,now,project);
 return optimizer.weeklyPrograms(ctx,0,"medium",{liveInputs:live,deadline:now+4*3600000,blockDrugs})[0];
}
const ready=x=>x.cycleExecution.filter(a=>["train","xanax","refill","candy"].includes(a.type)&&(a.type!=="train"||a.energy>0));
let p=plan({energy:150,drug:3600,refill:true});
assert.equal(p.id,"natural");assert.equal(ready(p)[0].at,0);assert.equal(ready(p)[0].energy,150);
assert.ok(p.calendarCycles.every(x=>x===null));
p=plan({energy:0,drug:0,refill:true});
assert.equal(p.id,"prewarxanax");assert.deepEqual(ready(p).map(a=>[a.type,a.at]),[["xanax",0],["train",0]]);
p=plan({energy:0,drug:3600,refill:false,blockDrugs:true});
assert.equal(p.id,"prewarrefill");assert.deepEqual(ready(p).map(a=>[a.type,a.at]),[["refill",0],["train",0]]);
p=plan({energy:150,drug:3600,refill:true,blockDrugs:true,candy:[{id:2,name:"Birthday Cupcake",amount:10}]});
assert.equal(p.id,"candytrain");assert.deepEqual(ready(p).map(a=>[a.type,a.at]),[["candy",0],["train",0]]);
assert.ok(crime.includes('btn.closest(".growth-tabs").querySelectorAll("[data-growth-tab]")'));
console.log("Live capped Energy, immediate Xanax/refill/candy batches, calendar grouping and dynamic tab keyboard checks passed.");

 // Dynamic reset safety: a small batch fits where the fixed 4-minute
 // threshold would wait; a large batch does not. At the exact reset the
 // next full quarter-hour is available. The book bypasses reset elsewhere.
assert.equal(seq.candyExecutionSeconds(10),45);
assert.equal(seq.candyExecutionSeconds(49),123);
assert.equal(seq.candyExecutionSeconds(0),null);
assert.equal(seq.candyResetWait(810,900,10),0);
assert.equal(seq.candyResetWait(810,900,49),91);
assert.equal(seq.candyResetWait(855,900,10),46);
assert.equal(seq.candyResetWait(900,900,49),0);
assert.equal(seq.candyResetWait(899.5,900,10),2);
assert.equal(seq.candyResetWait(0,900,500),null);
assert.equal(seq.happyResetWait(810,900),91);
assert.equal(seq.immediateCandyBatch({sequence:[{id:"candytrain"}],actions:[a("candy"),a("train")]}),true);
assert.equal(seq.immediateCandyBatch({sequence:[{id:"jump"}],actions:[a("candy"),a("train")]}),false);
assert.equal(seq.immediateCandyBatch({sequence:[{id:"maxenergy"}],actions:[a("candy"),a("train"),a("xanax",25200),a("train",25200)]}),false);
function nearReset(quantity,secondsToReset,tick=600,deadlineSeconds=14400){
 const at=Date.UTC(2026,11,16,12,15)-secondsToReset*1000;
 for(const k of Object.keys(state.fetchedAt))state.fetchedAt[k]=at;
 state.data.bars.bars.energy.current=150;ctx.state.currentEnergy=150;
 state.data.cooldowns.cooldowns.drug=3600;state.data.cooldowns.cooldowns.booster=0;
 state.data.refills.refills.energy_refill_used=true;state.data.money.money.points=0;
 state.inventory.Candy=[{id:2,name:"Birthday Cupcake",amount:quantity}];
 const live=optimizer.liveInputs(state,at,(key,bar,stamp,time)=>({...project(key,bar,stamp,time),nextTick:tick}));
 return optimizer.weeklyPrograms(ctx,0,"medium",{liveInputs:live,deadline:at+deadlineSeconds*1000,blockDrugs:true})[0];
}
p=nearReset(10,90);
assert.equal(p.id,"candytrain");assert.equal(ready(p)[0].at,0);
p=nearReset(49,90);
assert.equal(p.id,"candytrain");assert.equal(ready(p)[0].at,91);
p=nearReset(49,90,30);
assert.equal(p.id,"natural");assert.equal(ready(p)[0].at,0);
p=nearReset(49,90,600,150);
assert.equal(p.id,"natural");assert.equal(ready(p)[0].at,0);
console.log("Quantity-based candy reset window, real optimizer readiness, regeneration and deadline fallback passed.");

const waitState=new Function("actionable",crime.slice(crime.indexOf("  function opportunityWaitState("),crime.indexOf("  function energyPrepStatus("))+"\nreturn opportunityWaitState;")(x=>["train","xanax","refill","candy"].includes(x.type));
const future={generatedAt:1000,cycleExecution:[{type:"autoWait",at:0,end:30,reason:"Drug cooldown"},{type:"autoWait",at:30,end:60,reason:"Happiness reset"},a("xanax",60),a("candy",60),a("train",60)]};
assert.deepEqual(waitState(future,1000),{due:31000,waitKind:"drug"});
assert.deepEqual(waitState(future,31000),{due:61000,waitKind:"happy"});
p=nearReset(49,90);
assert.equal(p.cycleExecution[0].reason,"Happiness reset");
assert.deepEqual(waitState(p,p.generatedAt),{due:p.generatedAt+91000,waitKind:"happy"});
// Verify the tracked session uses exactly the same candy timing guard.
const sessionAt=Date.UTC(2026,11,16,12,13,30);
const sessionState={fetchedAt:{bars:sessionAt,cooldowns:sessionAt},data:{cooldowns:{cooldowns:{drug:0,booster:0}}},errors:{}};
const schedule=new Function("tornGuideApi","payload","tornBarProjection","tornTrainSequence","tornHappinessBook",
 crime.slice(crime.indexOf("  function observedSessionBooster("),crime.indexOf("  const sessionTime="))+"\nreturn sessionSchedule;")(
 {state:sessionState},k=>k==="cooldowns"?{drug:0,booster:0}:{energy:{current:150,maximum:150}},
 ()=>({current:150,maximum:150,until:600,interval:600,step:5}),{...seq,energyRefillUsedToday:()=>false},()=>({active:false}));
const batchSession=quantity=>({started:sessionAt,index:0,completed:{},sequence:[{id:"candytrain"}],actions:[{...a("candy"),quantity},a("train")],timing:{boosterCap:86400,candyCD:1800},maxEnergy:150,gym:{energy:10}});
assert.equal(schedule(batchSession(10),sessionAt)[0].due,sessionAt);
assert.equal(schedule(batchSession(10),sessionAt)[0].executionSeconds,45);
assert.equal(schedule(batchSession(49),sessionAt)[0].due,sessionAt+91000);
assert.equal(schedule(batchSession(49),sessionAt)[0].happyWait,true);
assert.equal(schedule({...batchSession(10),sequence:[{id:"jump"}]},sessionAt)[0].due,sessionAt+91000);
console.log("Forecast wait reason, distinct cooldown/reset countdowns, and tracked session reset policy passed.");

 // Compare the production hybrid pass with exactly the same pairwise
 // baseline. No new persisted preferences, artificial resource credit,
 // comparison filler or partial jump is permitted in the live forecast.
const baselineSrc=src.replace("const proposal=liveOpportunities?optimizeLiveMixtures(baseline,ids,end,cash,projection,cashCost):baseline;","const proposal=baseline;");
assert.notEqual(baselineSrc,src);
const baselineOptimizer=new Function("tornGuideApi","localStorage","payload",books+"\n"+baselineSrc+"\nreturn tornTrainSequence;")({state},{getItem:()=>null,setItem:()=>{}},(name,field)=>state.data[name]?.[field]??state.data[name]);
function hybridFixture(hours,{energy=150,blockDrugs=false,requireDrugClear=false,reserveXanax=0,excludeOwned=true,budget=0,warStart=null}={}){
 for(const k of Object.keys(state.fetchedAt))state.fetchedAt[k]=now;
 state.data.cooldowns.cooldowns.drug=3600;state.data.cooldowns.cooldowns.booster=0;
 state.data.bars.bars.energy.current=energy;ctx.state.currentEnergy=energy;
 state.data.refills.refills.energy_refill_used=false;state.data.money.money.points=30;
 state.inventory.Candy=[{id:2,name:"Birthday Cupcake",amount:20}];state.inventory.Drug=[{id:1,name:"Xanax",amount:10}];
 const live=optimizer.liveInputs(state,now,project);
 const options={liveInputs:live,deadline:now+hours*3600000,blockDrugs,requireDrugClear,reserveXanax,excludeOwned,warStart};
 const previous=baselineOptimizer.weeklyPrograms(ctx,budget,"medium",options)[0],next=optimizer.weeklyPrograms(ctx,budget,"medium",options)[0];
 assert.ok(previous&&next);assert.ok(next.gain>=previous.gain-1e-7);
 assert.ok(next.cashCost<=budget);assert.ok(next.forecastSeconds<=next.horizonSeconds);
 assert.equal(next.calendarCycles.length,next.execution.length);
 assert.ok(next.sequence.every((x,i,arr)=>!x.partial&&x.at>=x.start&&(!i||x.start>=arr[i-1].at)));
 assert.ok(next.cycleExecution.some(x=>x.type==="train"&&x.energy>0));
 assert.ok(next.execution.filter(x=>x.type==="candy").reduce((n,x)=>n+x.quantity,0)<=20);
 assert.ok(next.execution.filter(x=>x.type==="xanax").reduce((n,x)=>n+x.quantity,0)<=10-reserveXanax||budget>0);
 if(blockDrugs)assert.ok(next.execution.every(x=>!["xanax","ecstasy"].includes(x.type)));
 if(requireDrugClear)assert.ok(next.execution.every(x=>!["xanax","ecstasy"].includes(x.type)||x.at+(x.type==="xanax"?Math.max(28800,next.timing.xanaxCD):Math.max(14400,next.timing.ecstasyCD))<=next.horizonSeconds));
 if(warStart!=null)assert.ok(next.execution.every(x=>x.type!=="refill"||Math.floor((now+x.at*1000)/86400000)<Math.floor(warStart/86400000)));
 return {previous,next};
}
let hybrid=hybridFixture(4);
assert.equal(new Set(hybrid.previous.sequence.map(x=>x.id)).size,2);
assert.ok(new Set(hybrid.next.sequence.map(x=>x.id)).size>=3);
assert.ok(hybrid.next.gain>hybrid.previous.gain);
assert.ok(hybrid.next.execution.some(x=>x.type==="candy"));
assert.ok(hybrid.next.execution.some(x=>x.type==="xanax"));
assert.ok(hybrid.next.execution.some(x=>x.type==="refill"));
assert.ok(hybrid.next.calendarCycles.every(x=>x===null));
for(const hours of [12,24,168])hybridFixture(hours);
hybridFixture(4,{blockDrugs:true});
hybridFixture(4,{requireDrugClear:true});
hybridFixture(12,{reserveXanax:10});
hybridFixture(12,{excludeOwned:false});
hybridFixture(12,{warStart:now+3600000});
const repeat=hybridFixture(4);
assert.deepEqual(repeat.next,hybrid.next);
console.log("Hybrid optimizer beats the pairwise fixture, preserves baseline gain, deterministic output, budget, stock, drug clearance and war refill reservations.");
