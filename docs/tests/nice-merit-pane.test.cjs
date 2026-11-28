"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const data={honors:{honors:[]},honorCatalog:{honors:[{id:888,name:"Nice",description:"Nice",category:"Gym"}]},merits:{merits:{available:1}}};
const payload=(k,v)=>data[k]?.[v]??null;
const safe=x=>String(x??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const stats={strength:42068.12345,defense:68,speed:69,dexterity:68},live={stats,owner:"123",stamp:10,gym:{name:"Gym <fixture>",energy:5,strength:2,defense:2,speed:2,dexterity:2},happy:100,energy:10,multipliers:{strength:1,defense:1,speed:1,dexterity:1}};
let current=live;
const {m}=new Function("payload","safe","tornStatPlanner",read("nice-merit-planner.js")+"\n"+read("merit-guide.js")+"\nreturn {m:tornMeritGuide};")(payload,safe,{niceLiveInputs:()=>current,internal:{oneTrain:()=>1}});
let html=m.render();
assert.ok(html.includes("Suggested route: 3 trains")&&html.includes("15 Energy")&&html.includes("Needs 5 more Energy"));
assert.ok(html.includes("1 gym checked"));assert.ok(html.includes("Predicted 5 / 5"));
assert.ok(html.includes("Gym &lt;fixture&gt;")&&html.includes('value="42068.12345"'));
assert.ok(!html.includes("Individual stat opportunities in unlocked gyms")&&!html.includes("nice-opportunity-table"));
assert.ok(m.niceNotice()?.rows.some(r=>r.stat==="SPD"&&r.hold));
const nextTable=html.match(/<table class="crime-table nice-merit-table">[\s\S]*?<\/table>/)?.[0];
assert.ok(nextTable);
assert.equal((nextTable.match(/<th scope="row">/g)||[]).length,4);
for(const name of ["Strength","Defense","Speed","Dexterity"])assert.equal((nextTable.match(new RegExp('<th scope="row">'+name+'</th>','g'))||[]).length,1);
current={...live,stats:{strength:68,defense:419,speed:68,dexterity:68},gym:{...live.gym,id:1,name:"Active strength only",defense:0,speed:0,dexterity:0},gyms:[{...live.gym,id:1,name:"Active strength only",defense:0,speed:0,dexterity:0},{...live.gym,id:2,name:"Other unlocked gym",strength:0}] ,unlockListKnown:true};
html=m.render();
const upper=html.match(/<table class="crime-table nice-merit-table">[\s\S]*?<\/table>/)?.[0];
assert.ok(upper&&upper.includes("Other unlocked gym")&&upper.includes("Active strength only")&&upper.includes('<th scope="col">Gym</th>'));
assert.ok(html.includes("2 gyms checked"));assert.ok(html.includes("Suggested partial route:"));assert.ok(!html.includes("nice-opportunity-table"));
current={...live,stats:{strength:1,defense:1,speed:1,dexterity:1},gym:{...live.gym,strength:0,defense:0,speed:0,dexterity:0}};
html=m.render();
assert.ok(html.includes("No available unlocked gym has usable training data."));assert.ok(!html.includes("nice-opportunity-table"));
current={...live,reason:"Stale gym"};html=m.render();assert.ok(html.includes("Stale gym")&&!html.includes("Suggested route:"));
current={reason:"Connect first"};assert.ok(m.render().includes("Connect first"));
current={...live,stats:{strength:696969,defense:42069,speed:1,dexterity:1}};assert.ok(m.render().includes("Digit requirement met"));
data.honors.honors=[888];assert.ok(m.render().includes("Nice is already earned"));assert.equal(m.niceNotice(),null);
const index=read("index.html");assert.ok(index.indexOf("./nice-merit-planner.js")<index.indexOf("./merit-guide.js"));
assert.ok(/guide-features\.js\?v=/.test(index)&&/styles\.css\?v=/.test(index));
console.log("Nice merit pane: route, energy gap, precision, escaped gym, stale/disconnected/earned states, script order and cache versions passed.");

// The title bar uses a lightweight read-only model, separate from the
// expensive route solver. Simulate clock, stale data and book effects.
const quarter=900000,now=10*quarter+120000;
const account={identity:{id:123},loading:false};
let connected=true,book={active:false,known:true},barInputs={energy:{current:150,maximum:150},happy:{current:4376,maximum:4500,step:5,nextTick:780,estimated:false,observedAt:now}};
const modelCode=read("merit-guide.js");
const h=new Function("payload","safe","tornGuideApi","tornTrainSequence","tornBarProjection","tornHappinessBook","homeCountdown",modelCode+"\nreturn tornMeritGuide;")(payload,safe,{state:account,isConnected:()=>connected},{liveInputs:()=>barInputs},()=>null,()=>book,seconds=>String(Math.ceil(seconds)));
let header=h.niceHeaderModel(now);
assert.equal(header.energy,"150 / 150");assert.equal(header.happy,"4,376 / 4,500");assert.equal(header.label,"Next +5 Happy");assert.equal(header.countdown,"780");
barInputs.happy={...barInputs.happy,current:10000};header=h.niceHeaderModel(now);
assert.equal(header.label,"Happiness reset");assert.equal(header.countdown,"780");
assert.equal(h.niceHeaderModel(now+780000).happy,"Refresh needed");
book={active:true,known:true};header=h.niceHeaderModel(now);assert.equal(header.happy,"10,000 / 99,999");assert.equal(header.label,"Next +5 Happy");
book={active:false,known:false};assert.equal(h.niceHeaderModel(now).label,"Possible reset");
book={active:false,known:true};barInputs.happy={...barInputs.happy,current:4500};assert.equal(h.niceHeaderModel(now).countdown,"FULL");
barInputs.happy=null;assert.equal(h.niceHeaderModel(now).happy,"—");
account.loading=true;assert.equal(h.niceHeaderModel(now).busy,true);
connected=false;assert.equal(h.niceHeaderModel(now).connected,false);
assert.ok(html.includes("data-nice-refresh")&&html.includes("data-nice-energy")&&html.includes("data-nice-countdown"));
console.log("Nice header: energy, regeneration, over-cap reset, elapsed reset, book exception, stale/guest and busy states passed.");

 // Recalculate using the same snapshot for table and notice when a local
 // Happiness regeneration tick changes the projected amount. The solver
 // fingerprint changes only on actual input changes, not wall-clock seconds.
 data.honors.honors=[];
 let projected={...live,stats:{strength:69,defense:419,speed:6969,dexterity:69},happy:100};
 let gainCalls=0;
 const clocked=new Function("payload","safe","tornStatPlanner",read("nice-merit-planner.js")+"\n"+read("merit-guide.js")+"\nreturn tornMeritGuide;")(payload,safe,{niceLiveInputs:now=>({...projected,happy:now>=1000?105:100}),internal:{oneTrain:(s,h,d,c,m,stat)=>{gainCalls++;return stat==="defense"?(h>=105?1:0.05):stat==="strength"?69414:0;}}});
 const beforeTick=clocked.niceSnapshot(999),beforeHTML=clocked.niceRoute(beforeTick),calls=gainCalls;
 clocked.niceNotice(beforeTick);assert.equal(gainCalls,calls);
 const steady=clocked.niceSnapshot(998);assert.equal(steady.fingerprint,beforeTick.fingerprint);
 const afterTick=clocked.niceSnapshot(1000);assert.ok(afterTick.fingerprint!==beforeTick.fingerprint);
 const afterHTML=clocked.niceRoute(afterTick);assert.ok(gainCalls>calls);
 const afterCalls=gainCalls,notice=clocked.niceNotice(afterTick);
 assert.equal(gainCalls,afterCalls);assert.ok(notice.rows.some(r=>r.stat==="STR"&&r.hold));assert.ok(notice.rows.some(r=>r.stat==="DEF"&&r.trains===1));
 assert.ok(beforeHTML!==afterHTML&&afterHTML.includes("Happiness 105"));
 assert.equal(clocked.niceSnapshot(1001).fingerprint,afterTick.fingerprint);
 assert.ok(read("right-rail.js").includes("function tickNice(snapshot)")&&read("merit-guide.js").includes("tornRightRail.tickNice(snapshot)"));
 console.log("Nice regeneration tick: changed Happiness invalidates route once; table and rail share the same snapshot and cache.");

 data.honors.honors=[];
 const candyLive={...live,stats:{strength:60,defense:420,speed:69,dexterity:69},happy:100,energy:5,candy:{limit:3,held:3,cap:24},gym:{...live.gym,defense:0,speed:0,dexterity:0}};
 const solver=new Function(read("nice-merit-planner.js")+"\nreturn tornNiceMerit;")();
 let combinedRuns=0,checkpointRuns=0;
 const watchedSolver={...solver,
   solveAcrossGyms(...args){combinedRuns++;return solver.solveAcrossGyms(...args);},
   closerCheckpoint(...args){checkpointRuns++;return solver.closerCheckpoint(...args);}
 };
 const candyPane=new Function("payload","safe","tornStatPlanner","tornNiceMerit",read("merit-guide.js")+"\nreturn tornMeritGuide;")(payload,safe,{niceLiveInputs:()=>candyLive,internal:{oneTrain:(s,h)=>h>=125?9:1}},watchedSolver);
 const candyHTML=candyPane.render(),candyNotice=candyPane.niceNotice();
 assert.ok(candyHTML.includes("Closer checkpoint: 1 train \u00b7")&&candyHTML.includes("1 × 25H candy before training"));
 assert.ok(candyNotice.rows.some(r=>r.stat==="STR"&&r.candy===1&&r.trains===1));
 assert.ok(candyNotice.rows.some(r=>r.stat==="DEF"&&r.hold));
 assert.equal(combinedRuns,1);assert.equal(checkpointRuns,1);
 candyLive.candy={limit:0,held:3,cap:24};
 assert.ok(!candyPane.niceNotice().rows.some(r=>r.candy>0));
 assert.equal(combinedRuns,1);assert.equal(checkpointRuns,2);
 console.log("Nice pane and rail notice share candy timing and recalculate on allowance changes.");
