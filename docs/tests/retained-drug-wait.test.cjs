"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const src=fs.readFileSync(path.join(__dirname,"..","crime-guide.js"),"utf8");
const start=src.indexOf("  function observedSessionBooster("),end=src.indexOf("  const sessionTime=",start);
const now=Date.UTC(2026,11,16,19,58),returnAt=Date.UTC(2026,11,16,21,12),ready=Date.UTC(2026,11,16,23,23),midnight=Date.UTC(2026,11,17),H=3600000;
const data={bars:{energy:{current:80,maximum:150}},cooldowns:{drug:(ready-now)/1000,booster:0}};
const state={data,fetchedAt:{bars:now,cooldowns:now},errors:{},cachedSources:{}};
const schedule=new Function("tornGuideApi","payload","tornBarProjection","tornTrainSequence","tornHappinessBook",src.slice(start,end)+"\nreturn sessionSchedule;")({state},k=>data[k],()=>({current:80,maximum:150,until:600,interval:600,step:5}),{energyRefillUsedToday:()=>true,happyResetWait:()=>0},()=>({active:false}));
const dose={type:"xanax",at:25200,quantity:1,waitsBefore:[{reason:"Drug cooldown",duration:25200,end:25200}]};
const base={started:now-H,index:0,completed:{},actions:[{type:"train",energy:80,at:0},dose,{type:"train",energy:250,at:25200}],timing:{xanaxCD:25200},maxEnergy:150,gym:{energy:10}};
const bytes=JSON.stringify(base),eq=assert.equal;
let rows=schedule(base,now,returnAt);eq(rows[0].due,returnAt);eq(rows[1].due,ready);eq(rows[2].due,ready);eq(JSON.stringify(base),bytes);
// A retained midnight refill must precede the later dose, but it must not
// restart the old cooldown wait.
const midnightPlan={...base,actions:[{type:"refill",at:0,midnightRefill:true},{type:"train",energy:150,at:0},dose]};
rows=schedule(midnightPlan,now,returnAt);eq(rows[0].due,midnight);eq(rows[1].due,midnight);eq(rows[2].due,midnight);
// Legacy derived notBefore is rebased; independent floor remains.
const confirmed={...base,index:1,lastConfirmed:now-H/2,completed:{0:now-H/2},notBefore:now-H/2+7*H};
eq(schedule(confirmed,now,returnAt)[1].due,ready);
eq(schedule({...confirmed,notBefore:ready+H},now,returnAt)[1].due,ready+H);
// A recent observation overrides a longer speculative cooldown after a
// confirmed dose, but cached/error/old evidence cannot shorten it.
const prior={...confirmed,actions:[{type:"xanax",at:0},dose],drugUntil:now+8*H};
eq(schedule(prior,now,returnAt)[1].due,ready);
state.cachedSources.cooldowns=true;eq(schedule(prior,now,returnAt)[1].due,now+8*H);state.cachedSources={};
state.errors.cooldowns="failed";eq(schedule(prior,now,returnAt)[1].due,now+8*H);state.errors={};
state.fetchedAt.cooldowns=now-301000;eq(schedule(prior,now,returnAt)[1].due,now+8*H);state.fetchedAt.cooldowns=now;
// Unknown/manual intervals remain intact; malformed wait metadata cannot
// erase any spacing.
for(const waitsBefore of [undefined,[{reason:"Manual wait",duration:25200,end:25200}],[{reason:"Drug cooldown",duration:30000,end:25200}]]){
 const p={...base,actions:[base.actions[0],{...dose,waitsBefore}]};eq(schedule(p,now,returnAt)[1].due,returnAt+7*H);
}
// A second planned dose still needs the projected seven-hour cooldown.
const two={...base,actions:[...base.actions,{...dose,at:50400,waitsBefore:[{reason:"Drug cooldown",duration:25200,end:50400}]}]};
eq(schedule(two,now,returnAt)[3].due,ready+7*H);
// Delayed real readiness wins even after rebasing; never consume abroad.
data.cooldowns.drug=5*3600;eq(schedule(base,now,returnAt)[1].due,now+5*H);
data.cooldowns.drug=0;eq(schedule(base,now,returnAt)[1].due,returnAt);
console.log("Retained cooldown wait rebasing, midnight order, real cooldown and stale evidence guards passed.");

data.cooldowns.drug=(ready-now)/1000;
const preTrain={...base,actions:[{type:"train",energy:80,at:25200,waitsBefore:[{reason:"Drug cooldown before Xanax",duration:25200,end:25200}]},{type:"xanax",at:25200}]};
rows=schedule(preTrain,now,returnAt);eq(rows[0].due,ready);eq(rows[1].due,ready);
const preCandy={...base,actions:[{type:"candy",quantity:1,at:25200,waitsBefore:[{reason:"Drug cooldown before happiness boost",duration:25200,end:25200}]},{type:"ecstasy",at:25200}]};
rows=schedule(preCandy,now,returnAt);eq(rows[0].due,ready);eq(rows[1].due,ready);
const unmatched={...preTrain,actions:[preTrain.actions[0],{type:"refill",at:25200}]};
eq(schedule(unmatched,now,returnAt)[0].due,Math.max(returnAt,base.started+7*H));
const overlap={...base,actions:[base.actions[0],{...dose,waitsBefore:[...dose.waitsBefore,{reason:"Manual wait",duration:3600,end:25200}]}]};
eq(schedule(overlap,now,returnAt)[1].due,returnAt+7*H);
rows=schedule(midnightPlan,now,returnAt);
eq(rows[2].timingReview.readyAt,ready);eq(rows[2].timingReview.due,midnight);
eq(rows[2].timingReview.delay,37*60000);eq(rows[2].timingReview.refillFirst,true);
eq(schedule(base,now,returnAt)[1].timingReview,undefined);
state.cachedSources.cooldowns=true;eq(schedule(midnightPlan,now,returnAt)[2].timingReview,undefined);state.cachedSources={};
eq(schedule(two,now,returnAt)[3].timingReview,undefined);
assert.ok(src.includes("detail:retainedTimingText(timingReview)"));
assert.ok(src.includes("esc(retainedTimingText(timingReview))"));
