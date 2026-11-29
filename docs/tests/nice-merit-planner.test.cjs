"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const {nice,train}=new Function(read("nice-merit-planner.js")+"\n"+read("stats-calculator.js")+"\nreturn {nice:tornNiceMerit,train:tornStatPlanner.internal};")();
const stats=(strength,defense,speed,dexterity)=>({strength,defense,speed,dexterity});
const gym={name:"fixture",energy:5,...stats(2,2,2,2)},multipliers=stats(1,1,1,1);
assert.deepEqual(nice.count(4206969.99),{n69:2,n420:1,total:3,mask:3});
assert.equal(nice.count(123.69420).total,0);assert.equal(nice.count(69420).total,2);
assert.equal(nice.count(Number.MAX_SAFE_INTEGER),null);assert.equal(nice.count(-1),null);
assert.equal(nice.inspect(stats(696969,42069,1,1)).met,true);
assert.equal(nice.inspect(stats(6969696969,1,1,1)).met,false);
assert.equal(nice.inspect(stats(420420420420420,1,1,1)).met,false);
assert.equal(nice.inspect(stats(6,9,420,696969)).met,false);
const gain=()=>1,base=stats(42068,68,69,68);
const plan=nice.solve({stats:base,happy:100,gym,multipliers,maxTrains:5},gain);
assert.equal(plan.status,"plan");assert.equal(plan.trains,3);assert.equal(plan.energy,15);
assert.deepEqual(plan.rows.map(r=>r.trains),[1,1,0,1]);assert.equal(plan.result.met,true);
assert.equal(nice.solve({stats:base,happy:100,gym,multipliers,maxTrains:2},gain).status,"not-found");
assert.equal(nice.solve({stats:base,happy:100,gym:{...gym,strength:0},multipliers,maxTrains:5},gain).status,"not-found");
assert.equal(nice.solve({stats:stats(696969,42069,1,1)},gain).status,"met");
assert.equal(nice.solve({stats:stats(1,2,3,4),happy:null,gym,multipliers},gain).status,"unavailable");
// Verify changing Happiness across stats, not independent fixed-happy gains.
const changing=nice.solve({stats:stats(42068,68,69,68),happy:100,gym,multipliers,maxTrains:5},(s,h)=>h>=90?1:10);
assert.equal(changing.status,"plan");assert.equal(changing.result.met,true);
// Cross-check against brute force using the actual shared gain model.
function brute(input){
 let best=Infinity;
 function visit(i,used,values){
  if(i===nice.order.length){if(nice.inspect(values).met)best=Math.min(best,used);return;}
  const stat=nice.order[i];let v=input.stats[stat],happy=Math.max(0,input.happy-used*input.gym.energy*.5);
  for(let n=0;n<=input.maxTrains-used;n++){
   visit(i+1,used+n,{...values,[stat]:v});
   v+=train.oneTrain(v,happy,input.gym[stat],input.gym.energy,input.multipliers[stat],stat);happy=Math.max(0,happy-input.gym.energy*.5);
  }
 }
 visit(0,0,{});return best;
}
for(const values of [stats(42068,68,69,68),stats(420690,69000,6969,420),stats(69600,42000,69000,68000),stats(123456,234567,345678,456789)]){
 const input={stats:values,happy:4500,gym,multipliers,maxTrains:9},out=nice.solve(input,train.oneTrain),expected=brute(input);
 assert.equal(out.status==="met"?0:out.status==="plan"?out.trains:Infinity,expected);
 if(out.status==="plan"){
  let h=input.happy;
  for(const row of out.rows){const r=train.trainBlock(row.value,h,row.energy,gym,row.stat,multipliers[row.stat]);assert.equal(r.stat,row.after);h=r.happy;}
  assert.equal(out.result.met,true);
 }
}
console.log("Nice honor integer patterns, both types, per-stat boundary, minimum bounded trains, restricted gym, shared Happiness and gain replay passed.");

const unlocked=train.niceUnlockedGyms([
 {id:1,name:"A",energy:5},{id:2,name:"B",energy:10},{id:3,name:"C",energy:25},{id:4,name:"D",energy:10}
],{gym:{active_gym:{id:1},unlocked_gyms:[{id:1,available:true},{id:2,available:true},{id:3,available:false},{id:999,available:true}]}},{id:1,name:"A",energy:5});
assert.deepEqual(unlocked.gyms.map(g=>g.id),[1,2]);assert.equal(unlocked.unavailable,1);assert.equal(unlocked.unresolved,1);
assert.equal(train.niceUnlockedGyms([{id:1,name:"A"},{id:2,name:"B"}],{gym:{active_gym:1}},{id:1,name:"A"}).unlockListKnown,false);
const multi=nice.opportunities({stats:stats(68,419,69,0),happy:100,energy:5,gyms:[{id:1,...gym},{id:2,...gym,name:"second",energy:10,strength:0}],multipliers,maxTrains:3},gain);
assert.equal(multi.checked,7);
assert.ok(multi.rows.some(r=>r.stat==="strength"&&r.pattern==="69"&&r.trains===1&&r.affordable));
assert.ok(multi.rows.some(r=>r.stat==="defense"&&r.pattern==="420"&&r.gymId==="2"&&r.trains===1&&!r.affordable));
assert.ok(!multi.rows.some(r=>r.stat==="strength"&&r.gymId==="2"));
assert.ok(!multi.rows.some(r=>r.stat==="speed"&&r.trains===0));
const preserved=nice.opportunities({stats:stats(6900,1,1,1),happy:100,energy:0,gyms:[{id:1,...gym}],multipliers,maxTrains:1},gain);
assert.ok(preserved.rows.some(r=>r.stat==="strength"&&!r.improved&&r.affordable===false));
assert.equal(nice.opportunities({stats:base,happy:null,gyms:[gym],multipliers},gain).status,"unavailable");
console.log("Nice unlocked gym availability, individual independent stat hits, affordability, existing-match distinction and stale input guard passed.");

 // Display projection selects the nearest HIGHER integer value, not the
 // first sorted alert (which may prioritize progress/completion or energy).
 const nearGym={...gym,id:10,name:"Slow gym",energy:10,strength:1,defense:0,speed:0,dexterity:0};
 const farGym={...gym,id:11,name:"Fast gym",energy:5,strength:2,defense:0,speed:0,dexterity:0};
 const valueGain=(s,h,d)=>d===1?0.5:351;
 const next=nice.opportunities({stats:stats(68.1,1,1,1),happy:100,energy:5,gyms:[farGym,nearGym],multipliers,maxTrains:3},valueGain);
 assert.deepEqual(next.nextByStat.map(x=>x.stat),nice.order);
 assert.equal(next.nextByStat[0].hit.gymId,"10");
 assert.equal(Math.floor(next.nextByStat[0].hit.after),69);
 assert.equal(next.nextByStat[0].hit.trains,2);
 assert.ok(next.nextByStat.slice(1).every(x=>x.hit===null));
 // Matching only the original integer is not the next occurrence.
 const fractional=nice.opportunities({stats:stats(6900.1,1,1,1),happy:100,gyms:[nearGym],multipliers,maxTrains:3},()=>0.5);
 assert.ok(fractional.rows.some(r=>r.stat==="strength"&&Math.floor(r.after)===6900));
 assert.equal(Math.floor(fractional.nextByStat[0].hit.after),6901);
 const tied=nice.opportunities({stats:stats(68,1,1,1),happy:100,gyms:[nearGym,{...nearGym,id:12,name:"Cheaper",energy:5}],multipliers,maxTrains:1},gain);
 assert.equal(tied.nextByStat[0].hit.gymId,"12");
 const noNext=nice.opportunities({stats:stats(6900.1,1,1,1),happy:100,gyms:[nearGym],multipliers,maxTrains:1},()=>0.1);
 assert.equal(noNext.nextByStat[0].hit,null);
 console.log("Nice display: one nearest higher whole-number endpoint per stat, gym tie-break and no-match rows passed.");

 // Combined all-gym search: neither gym can train every required stat.
 const strengthGym={id:51,name:"Strength gym",energy:5,...stats(2,0,0,0)};
 const otherGym={id:52,name:"Other gym",energy:10,...stats(0,2,2,2)};
 const multiInput={stats:base,happy:100,gyms:[strengthGym,otherGym],multipliers,maxTrains:5};
 const combined=nice.solveAcrossGyms(multiInput,gain);
 assert.equal(combined.status,"plan");assert.equal(combined.trains,3);assert.equal(combined.energy,25);
 assert.deepEqual(combined.rows.map(r=>r.gymId),["51","52",null,"52"]);
 assert.equal(combined.result.met,true);assert.equal(combined.finalHappy,87.5);
 const only=nice.solveAcrossGyms({...multiInput,gyms:[strengthGym]},gain);
 assert.equal(only.status,"partial");assert.equal(only.result.total,3);
 // Partial routes should populate the top table rather than return blanks.
 const partial=nice.solveAcrossGyms({stats:stats(68,419,68,68),happy:100,gyms:[strengthGym,otherGym],multipliers,maxTrains:4},gain);
 assert.equal(partial.status,"partial");assert.equal(partial.result.total,4);assert.equal(partial.result.n420,1);
 assert.equal(partial.trains,4);
 const no=nice.solveAcrossGyms({stats:stats(1,1,1,1),happy:100,gyms:[strengthGym,otherGym],multipliers,maxTrains:1},gain);
 assert.equal(no.status,"not-found");assert.equal(no.energy,0);assert.equal(no.rows.length,4);
 assert.ok(no.rows.every(r=>r.trains===0&&r.after===r.value));
 // Happiness MUST be replayed through each selected block, including
 // different gym costs; do not combine independent opportunity endpoints.
 const differentHappy=(s,h,d,c,_,stat)=>stat==="strength"?1:h===97.5?1:10;
 const coupled=nice.solveAcrossGyms({stats:stats(42068,68,69,69),happy:100,gyms:[strengthGym,otherGym],multipliers,maxTrains:2},differentHappy);
 assert.equal(coupled.status,"plan");assert.equal(coupled.energy,15);assert.equal(coupled.result.met,true);
 // Validate actual calculator replay for synthetic gyms and integer stats
 // from the reported screenshot; no claims about actual account perks.
 const fixtureGyms=[{id:1,name:"Premier Fitness",energy:5,...stats(2,2,2,2)},{id:2,name:"Average Joes",energy:5,...stats(2.4,2.8,2.4,2.4)},{id:5,name:"Silver Gym",energy:5,...stats(3.4,3.4,3.6,3.2)},{id:12,name:"Core",energy:10,...stats(5,5,5.2,5)},{id:18,name:"Gun Shop",energy:10,...stats(6.6,6.2,6.4,6.2)}];
 const screenshot={stats:stats(207649,723888,200065,51400),happy:4376,gyms:fixtureGyms,multipliers,maxTrains:200};
 const screenshotPlan=nice.solveAcrossGyms(screenshot,train.oneTrain);
 assert.ok(["plan","partial"].includes(screenshotPlan.status));
 let h=screenshot.happy,spent=0,trained=0;
 for(const row of screenshotPlan.rows){
   if(!row.trains){assert.equal(row.after,row.value);continue;}
   const g=fixtureGyms.find(g=>String(g.id)===row.gymId);
   assert.ok(g);const replay=train.trainBlock(row.value,h,row.energy,g,row.stat,multipliers[row.stat]);
   assert.equal(replay.stat,row.after);h=replay.happy;spent+=replay.used;trained+=row.trains;
 }
 assert.equal(spent,screenshotPlan.energy);assert.equal(trained,screenshotPlan.trains);assert.equal(h,screenshotPlan.finalHappy);
 assert.equal(nice.inspect(Object.fromEntries(screenshotPlan.rows.map(r=>[r.stat,r.after]))).total,screenshotPlan.result.total);
 console.log("Combined Nice route: mixed gyms, partial and no-progress states, cumulative Happiness and actual shared-model replay passed.");

 // A single-stat alternative is a valid combined route with zero trains
 // in the other three stats. Never sum independent opportunities.
 const fallbackInput={stats:stats(68,419,68,68),happy:100,gyms:[strengthGym,otherGym],multipliers,maxTrains:4};
 const independent=nice.opportunities(fallbackInput,gain);
 const fallbackCurrent=independent.current;
 const noRoute={status:"not-found",rows:fallbackCurrent.rows.map(r=>({...r,after:r.value,trains:0,energy:0})),result:fallbackCurrent,trains:0,energy:0,maxTrains:4,gyms:2};
 const fallback=nice.preferRoute(noRoute,independent,100);
 assert.equal(fallback.status,"partial");
 assert.equal(fallback.independent,true);
 assert.equal(fallback.rows.filter(r=>r.trains>0).length,1);
 assert.equal(fallback.result.total,1);
 assert.equal(fallback.energy,5);
 assert.equal(fallback.finalHappy,97.5);
 assert.equal(nice.preferRoute(partial,independent,100),partial);
 assert.equal(nice.preferRoute(combined,independent,100),combined);
 // Full requirement still requires both types, even if five occurrences
 // of only one type are possible.
 const typesInput={stats:stats(696969,6969,419,1),happy:100,gyms:[otherGym],multipliers,maxTrains:1};
 const typesReport=nice.opportunities(typesInput,gain);
 const only69={status:"not-found",result:typesReport.current,energy:0,trains:0,maxTrains:1};
 const completeFallback=nice.preferRoute(only69,typesReport,100);
 assert.equal(completeFallback.status,"plan");assert.equal(completeFallback.result.met,true);
 assert.equal(completeFallback.result.n420,1);
 assert.equal(completeFallback.rows.filter(r=>r.trains).length,1);
 console.log("Unified Nice route: independent fallback remains one coherent route, complete/partial preference and both-pattern requirement passed.");

 // Already-matched strength can reach a dual-pattern endpoint in 10
 // trains, but the other stat is cheaper in the first scenario.
 const holdGym={id:71,name:"Hold fixture",energy:5,...stats(1,1,0,0)};
 const holdStats=stats(69,419,6969,69);
 const holdInput={stats:holdStats,happy:1000,gyms:[holdGym],multipliers,maxTrains:20};
 const stepToBoth=(s,h,d,c,m,stat)=>stat==="strength"?69414:stat==="defense"?1:0;
 const holdPlan=nice.solveAcrossGyms(holdInput,stepToBoth);
 assert.equal(holdPlan.status,"plan");assert.equal(holdPlan.rows[0].trains,0);assert.equal(holdPlan.rows[1].trains,1);assert.equal(holdPlan.energy,5);
 const expensiveOther=(s,h,d,c,m,stat)=>stat==="strength"?69414:stat==="defense"?.0625:0;
 const changePlan=nice.solveAcrossGyms(holdInput,expensiveOther);
 assert.equal(changePlan.status,"plan");assert.equal(changePlan.rows[0].trains,10);assert.equal(changePlan.rows[1].trains,0);assert.equal(changePlan.energy,50);
 assert.equal(changePlan.result.n69,4);assert.equal(changePlan.result.n420,1);
 const sameOnly=nice.solveAcrossGyms({stats:stats(6900,1,1,1),happy:100,gyms:[holdGym],multipliers,maxTrains:1},gain);
 assert.equal(sameOnly.status,"not-found");assert.equal(sameOnly.rows[0].trains,0);
 console.log("Nice preservation: cheaper missing pattern elsewhere holds; costly alternative selects ten-train matched-stat upgrade; same-pattern churn rejected.");

 // A same-coverage STR endpoint must not be used merely to change the
 // Happiness phase for the next stat. DEF can reach 1420 in two trains.
 const churnGym={id:80,name:"Churn fixture",energy:5,...stats(1,1,0,0)};
 const churnInput={stats:stats(69,419,6969,69),happy:100,gyms:[churnGym],multipliers,maxTrains:2};
 const churnGain=(s,h,d,c,m,stat)=>stat==="strength"?100:h===97.5?1:1000;
 const churnPlan=nice.solveAcrossGyms(churnInput,churnGain);
 assert.equal(churnPlan.rows[0].trains,0);
 assert.equal(churnPlan.status,"plan");assert.equal(churnPlan.rows[1].trains,2);
 const currentChurn=nice.inspect(churnInput.stats);
 assert.equal(nice.usefulEndpoint(nice.count(207669),nice.count(207690),currentChurn),false);
 assert.equal(nice.usefulEndpoint(nice.count(207669),nice.count(69420),currentChurn),true);
 assert.equal(nice.usefulEndpoint(nice.count(69),nice.count(420),currentChurn),true);
 const hasBoth=nice.inspect(stats(69,420,1,1));
 assert.equal(nice.usefulEndpoint(nice.count(69),nice.count(420),hasBoth),false);
 assert.equal(nice.usefulEndpoint(nice.count(69),nice.count(6969),hasBoth),true);
 // A high-cost DEF gym makes burning 5E on STR attractive, but the
 // redundant STR train is forbidden regardless of that incidental effect.
 const restricted=[{id:91,name:"STR",energy:5,...stats(1,0,0,0)},{id:92,name:"DEF",energy:25,...stats(0,1,0,0)}];
 const noBurn=nice.solveAcrossGyms({...churnInput,gyms:restricted},churnGain);
 assert.equal(noBurn.rows[0].trains,0);assert.equal(noBurn.status,"not-found");
 console.log("Nice hold: same-coverage matched-stat Happiness manipulation excluded; genuine new occurrences and missing-type upgrades retained.");

 // Same-count STR replacement is only eligible if it beats another
 // stat's non-sacrificing missing-pattern endpoint in Energy.
 const swapGym={id:93,name:"Swap comparison",energy:5,...stats(1,1,0,0)};
 const swapInput={stats:stats(69,419,6969,69),happy:1000,gyms:[swapGym],multipliers,maxTrains:30};
 const expensiveSwap=(s,h,d,c,m,stat)=>stat==="strength"?351/9:stat==="defense"?1:0;
 const cheapDef=nice.solveAcrossGyms(swapInput,expensiveSwap);
 assert.equal(cheapDef.rows[0].trains,0);assert.equal(cheapDef.rows[1].trains,1);
 // Same-pattern swap can be cheaper than obtaining another 420, but
 // requires the rest of the route to replace the lost occurrence.
 const separate={stats:stats(69,419,6969,69),happy:1000,gyms:[swapGym],multipliers,maxTrains:10};
 const report=nice.opportunities(separate,expensiveSwap);
 const fakeSwap={stat:"strength",after:420,energy:45,trains:9,matches:nice.count(420),gymName:"Swap comparison"};
 const fakeReport={...report,rows:[fakeSwap,...report.rows]};
 const baseline={status:"not-found",rows:report.current.rows.map(r=>({...r,after:r.value,trains:0,energy:0})),result:report.current,energy:0,trains:0,maxTrains:10};
 assert.equal(nice.preferRoute(baseline,fakeReport,1000).rows[0].trains,0);
 console.log("Nice swap guard: preserve existing pattern when another stat supplies the missing type for less Energy.");

 // A 25H adjustment can reach a nearby digit with fewer trains.
 const candyGym={id:99,name:"Candy fixture",energy:5,...stats(1,0,0,0)};
 const candyInput={stats:stats(60,420,69,69),happy:100,gyms:[candyGym],multipliers,maxTrains:16,candyLimit:3};
 const candyGain=(s,h)=>h>=125?9:1;
 const normalReport=nice.opportunities(candyInput,candyGain),normal=nice.preferRoute(nice.solveAcrossGyms(candyInput,candyGain),normalReport,100);
 const close=nice.closerCheckpoint(candyInput,normal,normalReport,candyGain);
 assert.equal(close.trains,1);assert.equal(close.candy,1);assert.equal(close.candyAfter,0);assert.equal(close.rows[0].after,69);
 assert.equal(nice.closerCheckpoint({...candyInput,candyLimit:0},normal,normalReport,candyGain).candy??0,0);
 // Boosting before the first train changes that train's gain and cannot
 // reach the same endpoint as boosting after the first individual train.
 const betweenGain=(s,h)=>s===60?(h>=125?12:1):s===61&&h===122.5?8:1;
 const betweenReport=nice.opportunities(candyInput,betweenGain),betweenBase=nice.preferRoute(nice.solveAcrossGyms(candyInput,betweenGain),betweenReport,100);
 const between=nice.closerCheckpoint(candyInput,betweenBase,betweenReport,betweenGain);
 assert.equal(between.trains,2);assert.equal(between.candy,1);assert.equal(between.candyAfter,1);assert.equal(between.rows[0].after,69);
 assert.equal(train.niceCandyBudget({happy:100,booster:24*3600,stock:[{happy:25,qty:5}],cap:24}).limit,1);
 assert.equal(train.niceCandyBudget({happy:100,booster:24*3600+1,stock:[{happy:25,qty:5}],cap:24}).limit,0);
 assert.equal(train.niceCandyBudget({happy:100,booster:0,stock:[{happy:25,qty:2},{happy:50,qty:20}],cap:48}).limit,2);
 assert.equal(train.niceCandyBudget({happy:100,booster:null,stock:[],cap:24}),null);
 console.log("Nice nearby checkpoint: candy before/between individual trains, exact gain replay and inventory/cooldown allowance passed.");

 // A complete candy route may cost more than the first baseline block
 // while still costing less than the full baseline.
 const completeInput={stats:stats(68,100,6969,420),happy:100,gyms:[{...candyGym,defense:1}],multipliers,candyLimit:1};
 const completeGain=(s,h,d,c,m,stat)=>stat==="strength"?1:
   stat==="defense"&&s===101&&h>=122.5?69319:1;
 const completeReport=nice.opportunities(completeInput,completeGain);
 const completeBase=nice.preferRoute(nice.solveAcrossGyms({...completeInput,opportunityReport:completeReport},completeGain),completeReport,100);
 assert.equal(completeBase.result.met,true);
 assert.equal(completeBase.rows.find(row=>row.trains).energy,5);
 const cheaper=nice.closerCheckpoint(completeInput,completeBase,completeReport,completeGain);
 assert.equal(cheaper.result.met,true);
 assert.equal(cheaper.energy,10);
 assert.equal(cheaper.rows[1].after,69420);

 // A cheap partial checkpoint must never replace a complete route.
 const wholeInput={stats:stats(69,60,419,69),happy:100,gyms:[{...candyGym,strength:0,defense:1,speed:1}],multipliers,candyLimit:1,maxTrains:40};
 const wholeGain=(s,h,d,c,m,stat)=>stat==="defense"?(s===60&&h>=125?9:1):stat==="speed"?42069-419:0;
 const wholeReport=nice.opportunities(wholeInput,wholeGain),wholeBase=nice.preferRoute(nice.solveAcrossGyms(wholeInput,wholeGain),wholeReport,100);
 assert.equal(wholeBase.result.met,true);
 const whole=nice.closerCheckpoint(wholeInput,wholeBase,wholeReport,wholeGain);
 assert.equal(whole.result.met,true);
 assert.ok(whole.result.total>=5&&whole.result.n420>0&&whole.result.n69>0);
 // Only the carried Happiness after DEF's candy-assisted train makes
 // SPD's endpoint reachable. Direct candy on SPD is not sufficient.
 const chainGain=(s,h,d,c,m,stat)=>stat==="defense"&&s===60&&h>=125?9:stat==="speed"&&s===419&&h===122.5?42069-419:0;
 const chainReport=nice.opportunities(wholeInput,chainGain),chainBase=nice.preferRoute(nice.solveAcrossGyms(wholeInput,chainGain),chainReport,100);
 assert.equal(chainBase.result.met,false);
 const chain=nice.closerCheckpoint(wholeInput,chainBase,chainReport,chainGain);
 assert.equal(chain.result.met,true);assert.equal(chain.adaptiveContinuation,true);
 assert.equal(chain.trains,2);assert.equal(chain.energy,10);assert.equal(chain.result.total,5);
 let chainHappy=wholeInput.happy;
 for(const row of chain.rows){
   let v=row.value;
   for(let n=0;n<row.trains;n++){
     if(n===row.candyAfter)chainHappy=Math.min(99999,chainHappy+(row.candy??0)*25);
     v+=chainGain(v,chainHappy,1,5,1,row.stat);chainHappy=Math.max(0,chainHappy-2.5);
   }
   assert.equal(v,row.after);
 }
 assert.equal(chainHappy,chain.finalHappy);
 console.log("Nice full goal: complete route outranks cheap partial checkpoint; candy continuation exactly replays five occurrences and both types.");
