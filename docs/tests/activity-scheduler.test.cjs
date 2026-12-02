"use strict";
// Run from repository root: node docs/tests/activity-scheduler.test.cjs
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const source=fs.readFileSync(path.join(__dirname,"../activity-scheduler.js"),"utf8");
const storage=new Map(),api={state:{identity:{id:1}}},store={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
const scheduler=new Function("tornGuideApi","localStorage",source+"\nreturn tornActivityScheduler;")(api,store);
const H=3600000,now=Date.UTC(2026,10,26),ws={mode:"scheduled",adjustment:60,lead:120};
const war=scheduler.warWindow({start:now+48*H,end:now+72*H},ws,now);
assert.equal(war.cutoff,now+14*H);
assert.equal(war.clear,now+46*H);
assert.equal(war.phase,"upcoming");
assert.equal(scheduler.warWindow(war,ws,war.cutoff).phase,"stacking");
assert.equal(scheduler.warWindow(war,ws,war.start).phase,"active");
assert.equal(scheduler.warWindow(war,ws,war.end),null);
assert.equal(scheduler.limits({war,manual:[],now}).deadline,war.cutoff);
assert.equal(scheduler.limits({war,manual:[],now:war.cutoff}).blocked,true);
assert.equal(scheduler.limits({manual:[],now}).blocked,false);
assert.equal(scheduler.conflicts([{step:{type:"xanax"},done:false,due:war.cutoff-7*H}],war.cutoff,now),true);
assert.equal(scheduler.conflicts([{step:{type:"train"},done:false,due:war.cutoff-H}],war.cutoff,now),false);
assert.equal(scheduler.conflicts([{step:{type:"xanax"},done:true,due:war.cutoff+H}],war.cutoff,now),false);
const health=scheduler.addiction(true,["Battle stats reduced by 5% due to addiction"],scheduler.settings(),war);
assert.equal(health.penalty,5);
assert.equal(health.level,"restricted");
assert.equal(scheduler.addiction(false,[],scheduler.settings()).penalty,null);
assert.equal(scheduler.addiction(true,["Addiction penalty unknown"],scheduler.settings()).penalty,null);
assert.equal(scheduler.addiction(true,["Reduced by 5% due to addiction"],scheduler.settings()).blockDrugs,true);
const rehab=scheduler.rehabWindow({now,health,war,manual:[],actions:[now,now+8*H],travelAvailable:true,drugReady:now+8*H});
assert.ok(rehab&&rehab.start>now&&rehab.end<now+8*H);
assert.equal(rehab.overlapsCooldown,true);
assert.equal(scheduler.rehabWindow({now,health,war:{...war,phase:"stacking"},travelAvailable:true}),null);
assert.equal(scheduler.rehabWindow({now,health,war:{...war,cutoff:now+H},travelAvailable:true}),null);
assert.equal(scheduler.rehabWindow({now,health,travelAvailable:false}),null);
assert.ok(scheduler.saveEvent({id:"chain",kind:"chain",title:"Chain",start:now+2*H,end:now+3*H,blocking:true}));
assert.equal(scheduler.limits({war,now}).deadline,now+2*H);
assert.ok(scheduler.removeEvent("chain"));
const reserved=scheduler.budget(1000000,{...scheduler.settings(),sharedBudget:true,warReserve:800000,rehabReserve:500000},war,health);
assert.equal(reserved.training,0);assert.equal(reserved.shortfall,true);
const list=scheduler.schedule({now,war,rehab,manual:[],training:[{id:"t",kind:"training",title:"Train",start:now+H,end:now+H}],limit:war.cutoff});
assert.ok(list.some(e=>e.id==="war-cutoff"));
assert.ok(list.some(e=>e.id==="rehab-proposal"));
for(const view of ["agenda","timeline","week","month"])assert.ok(scheduler.render(list,{now,full:true,view}).includes("activity-calendar"));
console.log("Activity scheduler regression checks passed.");

const history=new Function("tornGuideApi","localStorage","tornLogGuide",source+"\nreturn tornActivityScheduler;")(api,store,{rehabHistory:()=>[{at:now-H,count:4,cost:800000,reduction:95},{at:now-24*H,count:6,cost:1200000,reduction:99},{at:now-48*H,count:5,cost:1000000,reduction:98}]});
const estimate=history.rehabCostEstimate(history.settings(),health,now);
assert.equal(estimate.count,5);assert.equal(estimate.rehabCost,1000000);assert.equal(estimate.cost,1054000);assert.equal(estimate.penalty,5);
assert.equal(history.rehabWindow({now,health,manual:[],travelAvailable:true}).cost,1054000);
assert.equal(history.budget(3000000,{...history.settings(),sharedBudget:true},null,health).rehabReserve,1054000);
const proposed=history.rehabWindow({now,health,manual:[],actions:[now],travelAvailable:true});
const rail=history.railEvents(history.schedule({now,rehab:proposed,manual:[]}),now);
const cash=rail.find(e=>e.rehabCash);assert.equal(cash.title,"$1,054,000 for rehab");assert.ok(cash.start<proposed.start);
const rendered=history.renderRailSchedule(rail,now);
assert.ok(rendered.includes("Recent rehab log payments")&&rendered.includes("Last logged payment: $800,000")&&!rendered.includes("Travel · Tentative / calculated · Proposal · not booked"));
assert.ok(!rail.find(e=>e.id==="rehab-proposal-out").detail.includes("$"));
assert.ok(rendered.includes('<span class="rail-cycle-line">$1.06M</span><span class="rail-cycle-line">for rehab</span>'));
assert.equal(history.railDescriptorLayout(history.railLayout(rail,now),now,480).trees.flatMap(x=>x.items).find(x=>x.event.rehabCash).height,28);
api.state.data={rehabStats:{personalstats:{rehabs:10,rehabcost:2200000}}};api.state.fetchedAt={rehabStats:now};
assert.equal(scheduler.rehabCostEstimate(scheduler.settings(),health,now).cost,274000);
console.log("History estimate, same budget reserve, separate pre-flight cash and compact flight popup passed.");

// Active next-hit deadline stays in Agenda; only explicit cooldown uses a bar.
api.state.data={factionChain:{chain:{id:7,current:20,max:100,timeout:180,cooldown:0}}};api.state.fetchedAt={factionChain:now};
let chain=scheduler.externalEvents(now),chainRows=scheduler.railEvents(chain,now);
assert.equal(chain.length,1);assert.ok(chain[0].railAgendaOnly);assert.equal(scheduler.railLayout(chainRows,now,12).bars.length,0);assert.equal(scheduler.railLayout(chainRows,now,12).pins.length,0);
assert.ok(scheduler.renderRailSchedule(chainRows,now,"agenda").includes("Active chain"));
api.state.data.factionChain.chain={id:7,current:20,max:100,timeout:0,cooldown:7200};
chain=scheduler.externalEvents(now+60000);chainRows=scheduler.railEvents(chain,now+60000);
assert.equal(chain.length,1);assert.equal(chain[0].id,"chain-cooldown");assert.equal(chain[0].end,now+2*H);
assert.equal(scheduler.railLayout(chainRows,now+60000,12).bars.length,1);assert.ok(scheduler.renderRailSchedule(chainRows,now+60000,"timeline",12).includes("CHAIN CD"));
api.state.data.factionChain.chain.timeout=180;chain=scheduler.externalEvents(now);assert.ok(chain[0].railAgendaOnly);
api.state.data.factionChain.chain={timeout:0,current:0};assert.equal(scheduler.externalEvents(now).length,0);
api.state.data.factionChain.chain={timeout:0,current:20,cooldown:"7200"};assert.equal(scheduler.externalEvents(now).length,0);
api.state.data={bars:{bars:{chain:{current:20,timeout:0,cooldown:3600}}}};api.state.fetchedAt={bars:now};
assert.equal(scheduler.externalEvents(now)[0].end,now+H);assert.equal(scheduler.externalEvents(now+6*60000).length,0);
console.log("Active chain Agenda-only, explicit cooldown bar, freshness and contradictory/unknown payload refusal passed.");

for(const p of [0,1,2]){const h=scheduler.addiction(true,["Reduced by "+p+"% due to addiction"],scheduler.settings(),war);assert.equal(scheduler.rehabWindow({now,health:h,manual:[],travelAvailable:true}),null);}
const four=scheduler.addiction(true,["Reduced by 4% due to addiction"],scheduler.settings());assert.equal(four.level,"recommended");assert.ok(scheduler.rehabWindow({now,health:four,manual:[],travelAvailable:true}));

const three=scheduler.addiction(true,["Reduced by 3% due to addiction"],scheduler.settings());assert.equal(three.level,"preferred");assert.ok(scheduler.rehabWindow({now,health:three,manual:[],travelAvailable:true}));
const legacy=scheduler.addiction(true,["Reduced by 3% due to addiction"],{...scheduler.settings(),preferred:4,recommended:5,restrict:5});assert.equal(legacy.level,"preferred");

const stackNow=war.cutoff+8*H,stackWar=scheduler.warWindow(war,ws,stackNow),cd=3600;
const prep=scheduler.warPreparation(stackWar,{energy:505,drug:cd},4,false,stackNow);
assert.equal(prep.remaining,2);
assert.equal(prep.completedStages,2);
assert.equal(prep.due,stackNow+cd*1000);
assert.equal(prep.doses.map(x=>x.stage).join(","),"3,4");
assert.equal(prep.doses.map(x=>x.energy).join(","),"755,1000");
assert.equal(prep.clearAt,prep.due+2*stackWar.cd);
assert.ok(prep.clearAt<stackWar.clear);
assert.ok(prep.label.includes("3 of 4"));
const flags=scheduler.schedule({now:stackNow,war:stackWar,preparation:prep,manual:[]}).filter(x=>x.id.startsWith("war-dose-"));
assert.equal(flags.map(x=>x.title).join("|"),"War stack · Xanax 3 of 4|War stack · Xanax 4 of 4");
assert.equal(flags[0].start,prep.due);
for(const [energy,stage,remaining] of [[0,1,4],[249,1,4],[250,2,3],[499,2,3],[500,3,2],[505,3,2],[750,4,1],[999,4,1],[1000,null,0]]){
 const t=war.cutoff,p=scheduler.warPreparation(scheduler.warWindow(war,ws,t),{energy,drug:0},4,false,t);
 assert.equal(p.remaining,remaining);assert.equal(p.doses[0]?.stage??null,stage);
 if(remaining)assert.equal(p.doses[0].at,t);
}
assert.equal(scheduler.warPreparation(stackWar,{energy:505,drug:0},1,false,stackNow).doses[0].stage,3);
assert.equal(scheduler.warPreparation(stackWar,{energy:505,drug:0},0,false,stackNow).doses.length,0);
assert.equal(scheduler.warPreparation(stackWar,{energy:505,drug:0},4,true,stackNow).doses.length,0);
assert.equal(scheduler.warPreparation(stackWar,null,4,false,stackNow).doses.length,0);
assert.equal(scheduler.warPreparation(stackWar,{energy:505,drug:0},4,false,stackWar.start-H).doses.length,0);
assert.equal(scheduler.warPreparation(war,null,null,false,now).doses.map(x=>x.stage).join(","),"1,2,3,4");
