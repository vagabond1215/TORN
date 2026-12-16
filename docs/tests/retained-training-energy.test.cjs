"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const src=fs.readFileSync(path.join(__dirname,"..","crime-guide.js"),"utf8");
const now=Date.UTC(2026,11,16,20,6),arrival=Date.UTC(2026,11,16,21,12),H=3600000;
const data={bars:{energy:{current:80,maximum:150}},cooldowns:{drug:11820,booster:0}};
const state={data,fetchedAt:{bars:now,cooldowns:now},errors:{},cachedSources:{}};
let current=80;
const seq={energyRefillUsedToday:()=>true,happyResetWait:()=>0,calendarValuation:()=>()=>[]};
const extract=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const schedule=new Function("tornGuideApi","payload","tornBarProjection","tornTrainSequence","tornHappinessBook",extract("  function observedSessionBooster(","  const sessionTime=")+"\nreturn sessionSchedule;")({state},k=>data[k],()=>({current,maximum:150,until:600,interval:600,step:5}),seq,()=>({active:false}));
const events=new Function("tornTrainSequence","sessionSchedule","trainingExecutionMode","number","actionable","tornActivityScheduler",extract("  function retainedTimingText(","  function calendarEvents(")+"\nreturn activityEventsForTraining;")(seq,schedule,()=>"structured",String,()=>true,{time:String});
const base={started:now-H,lastConfirmed:now-2*H,index:1,completed:{0:now-2*H},actions:[{type:"xanax",at:0},{type:"candy",quantity:10,at:0},{type:"train",energy:400,at:0},{type:"refill",at:0,midnightRefill:true},{type:"train",energy:150,at:0},{type:"xanax",at:25200},{type:"train",energy:250,at:25200}],timing:{xanaxCD:25200},maxEnergy:150,gym:{energy:10},label:"Maximum Energy"};
const bytes=JSON.stringify(base),eq=assert.equal;
let rows=schedule(base,now,arrival);
eq(rows.length,7);eq(rows[0].done,true);eq(rows[0].due,base.completed[0]);
eq(rows[1].due,null);eq(rows[2].energyReview.target,400);eq(rows[2].energyReview.available,110);eq(rows[3].due,null);eq(rows[6].due,null);
eq(events(base,null,now,null,arrival).length,0);eq(JSON.stringify(base),bytes);
current=400;rows=schedule(base,now,arrival);eq(rows[2].due,arrival);eq(rows[2].energyReview,undefined);eq(events(base,null,now,null,arrival).find(x=>x.action==="train").energy,400);
current=150;const ordinary={...base,actions:[base.actions[0],{type:"train",energy:150,at:0}]};eq(schedule(ordinary,now,arrival)[1].due,arrival);
const funded={...base,index:0,completed:{},actions:[{type:"xanax",at:0},{type:"train",energy:400,at:0}]};
eq(schedule(funded,now,arrival)[1].due,now+11820*1000);eq(schedule(funded,now,arrival)[1].energyReview,undefined);
current=80;const prefix={...base,index:0,completed:{},actions:[{type:"train",energy:80,at:0},{type:"candy",quantity:1,at:0},{type:"train",energy:400,at:0}]};
eq(events(prefix,null,now,null,arrival).length,1);eq(events(prefix,null,now,null,arrival)[0].energy,80);
current=400;
for(const stamp of [now+1,now-300001]){
  state.fetchedAt.bars=stamp;eq(schedule(base,now,arrival)[1].due,null);
}
state.fetchedAt.bars=now;
for(const source of [state.errors,state.cachedSources]){
  source.bars=true;eq(schedule(base,now,arrival)[1].due,null);delete source.bars;
}
eq(schedule({...ordinary,actions:[base.actions[0],{type:"train",energy:405,at:0}]},now,arrival)[1].due,null);
state.fetchedAt.bars=0;rows=schedule(base,now,arrival);eq(rows[1].due,null);eq(rows[2].energyReview.available,null);eq(events(base,null,now,null,arrival).length,0);
assert.ok(src.includes('!sessionSchedule(session)[session.index]?.energyReview'));
assert.ok(src.includes('rows.filter(x=>!x.energyReview)'));
console.log("Retained training Energy conservation passed.");
