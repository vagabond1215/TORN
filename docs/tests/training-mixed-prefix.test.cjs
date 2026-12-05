"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const source=fs.readFileSync(path.join(__dirname,"../stats-sequencer.js"),"utf8");
const exposed=source.replace("return {render,wire,simulate,weeklyPrograms,","return {optimizeChart,projectCycles,mixedProjection,cycleActions,weeklyPurchaseCost,marketInputs,setContext:c=>ctx=c,render,wire,simulate,weeklyPrograms,");
const items=[{id:1,name:"Xanax",market_value:830000},{id:2,name:"Ecstasy",market_value:50000},{id:3,name:"Erotic DVD",market_value:3300000},{id:4,name:"Birthday Cupcake",market_value:2000}];
const state={identity:{id:1},data:{profile:{donator_status:"Donator"},itemCatalog:{items},pointsCatalog:{pointsmarket:[{cost:30000}]}},inventory:{Candy:[{name:"Birthday Cupcake",amount:60}],Drug:[{name:"Xanax",amount:10}],Booster:[]},inventoryErrors:{},errors:{},fetchedAt:{}};
const ctx={comparisonPlanner:true,state:{statValues:{strength:211190},compareStat:"strength",currentEnergy:150,maxEnergy:150,happy:4525,maxHappy:4525},gym:{energy:10,strength:7.3},effectsFor:()=>({multiplier:1}),trainBlock:(stat,happy,energy)=>({stat:stat+Math.floor(energy/10)*(100+happy/1000*6+stat/10000),happy:Math.max(0,happy-Math.floor(energy/2)),used:Math.floor(energy/10)*10})};
function make(code){
 const P=new Function("tornGuideApi","localStorage","payload","tornHappinessBook","tornBookTileStatus","tornActiveBookEvidence","tornTrainingBooks",code+"\nreturn tornTrainSequence;")({state},{getItem:()=>null,setItem(){}},(name,field)=>state.data[name]?.[field]??state.data[name],()=>({active:false}),()=>"",()=>({entries:[],known:true}),[]);
 P.setContext(ctx);P.settings.tornClockMin=720;P.settings.resetAfterSec=900;P.marketInputs();return P;
}
const P=make(exposed),H=3600,end=63*H,budget=20000000,ids=["natural","maxenergy","mini","low","jump"],actionsFor=id=>P.cycleActions(id);
const seq=["low","jump","low"],options={respectOffset:false,actionsFor};
const prefix=P.mixedProjection(seq,end,{...options,prefixOnly:true});
const filled=P.mixedProjection(seq,end,{...options,terminalFiller:true,terminalXanax:true,partialBudget:budget});
const extension=P.mixedProjection([...seq,"maxenergy"],end,{...options,prefixOnly:true});
assert.equal(prefix.segments.length,3);assert.equal(prefix.partialSegment,null);
assert.ok(filled.partialSegment?.comparisonOnly);assert.equal(filled.partialSegment.start,prefix.elapsed);assert.equal(filled.elapsed,end);
assert.deepEqual(filled.log.slice(0,prefix.log.length),prefix.log);
assert.equal(extension.segments.length,4);assert.equal(extension.segments[3].start,prefix.elapsed);assert.equal(extension.partialSegment,null);
assert.deepEqual(extension.log.slice(0,prefix.log.length),prefix.log);
assert.ok(P.weeklyPurchaseCost()(filled)<=budget);
const live=P.mixedProjection(["jump"],2*H,{...options,fullCyclesOnly:true,terminalFiller:true});
assert.equal(live.log.length,0);assert.equal(live.partialSegment,null);
// Switch off just the supplemental pass to obtain a legacy baseline.
const baseline=make(exposed.replace("if(!manualMode&&lastOverride<0&&!projection.fullCyclesOnly&&!finishWindow&&ids.length>2&&Number.isFinite(end)){","if(false){"));
const candidates=p=>ids.map(id=>({id,data:p.projectCycles(id,Infinity,{end,continuous:true,partialBudget:budget,liveStart:true})}));
const old=baseline.optimizeChart(candidates(baseline),5,end,budget,[],{projection:{respectOffset:false,actionsFor:id=>baseline.cycleActions(id)}});
const next=P.optimizeChart(candidates(P),5,end,budget,[],{projection:options});
assert.ok(next.data.gain>=old.data.gain-1e-7);
assert.ok(P.weeklyPurchaseCost()(next.data)<=budget);
assert.ok(next.data.elapsed<=end);
assert.ok(next.data.segments.every((s,i,a)=>i===0||s.start===a[i-1].at));
const natural=P.mixedProjection(["natural"],2*H,{...options,terminalFiller:true,terminalXanax:false,partialBudget:0});
assert.equal(natural.costs.xanax,0);
console.log("Mixed-template prefix, terminal filler, budget, baseline and live scheduler separation passed.");
