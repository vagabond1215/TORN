"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const crime=read("crime-guide.js"),rail=read("right-rail.js"),scheduler=read("activity-scheduler.js");
const extract=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const now=Date.UTC(2026,11,1,19),war={start:now+46*3600000,cutoff:now+12*3600000,phase:"upcoming",cd:28800000,clear:now+44*3600000};
const state={identity:{id:1}},context={activity:{war,blocked:false,statusBlocked:false},session:null,inputs:{criticalIssues:[],energy:{current:150},happy:{current:5000},drug:0,booster:0},recoveryHeld:false,options:{blockDrugs:false}};
let key="A",calls=0,forecastCalls=0;
const {railSchedule,reusableRailForecast}=new Function("tornGuideApi","liveOptimizationContext","tornRoadmap","railForecastKey","calendarEvents","activityEventsForTraining","sessionDeadlineConflict","tornActivityScheduler","trainingRecommendationContext","currentRehabProposal",extract(crime,"  function reusableRailForecast(","  function rehabPanel(")+"\nreturn {railSchedule,reusableRailForecast};")({state},()=>context,{preferences:()=>({})},()=>key,(training)=>{calls++;return [{id:"war-dose-0",kind:"war",start:training.activity.war?.cutoff??now},...training.scheduled]},()=>[{id:"locked",kind:"training",start:now}],()=>false,{trainingReturnWindow:()=>null},(prefs,at,options)=>{assert.equal(options.reviewOnly,true);assert.equal(options.context,context);forecastCalls++;return {scheduled:[],rehab:null};},()=>null);
const training={id:"training-1",kind:"training",start:now+1000},snap={owner:"1",key:"A",at:now,rows:[training,{id:"old-war",kind:"war",start:now}]};
assert.equal(railSchedule(now,null).rows[0].id,"war-dose-0");
assert.equal(railSchedule(now,snap).rows.some(x=>x.id==="training-1"),true);
assert.equal(railSchedule(now,snap).rows.some(x=>x.id==="old-war"),false);
key="B";assert.equal(railSchedule(now,snap).rows.some(x=>x.id==="training-1"),false);
key="A";assert.equal(railSchedule(now+300001,snap).rows.some(x=>x.id==="training-1"),false);
state.identity.id=2;assert.equal(railSchedule(now,snap).rows.some(x=>x.id==="training-1"),false);
state.identity.id=1;context.session={drugRisk:false};assert.equal(railSchedule(now,null).rows.some(x=>x.id==="locked"),true);
context.recoveryHeld=true;assert.equal(railSchedule(now,snap).rows.some(x=>x.id==="locked"),false);
context.recoveryHeld=false;context.session=null;context.activity.war={...war,cutoff:now+2000};assert.equal(railSchedule(now,null).rows[0].start,now+2000);
assert.ok(calls>0);assert.ok(forecastCalls>0);assert.ok(!rail.includes("scheduleSnapshot.route===route"));
const calendar=new Function("tornTrainSequence","energyWarAdvice","tornActivityScheduler",extract(crime,"  function calendarEvents(","  // The rail is account-scoped")+"\nreturn calendarEvents;")({calendarValuation:()=>()=>null},()=>({doses:[],blocked:true}),{warPreparation:()=>({doses:[{at:war.cutoff}],tentative:true}),schedule:x=>[{id:"war-dose-0",unverified:x.preparation.unverified}]});
assert.equal(calendar({activity:{war:{...war,stale:true}},inputs:{},scheduled:[]},now)[0].unverified,true);
assert.ok(scheduler.includes("!prep.unverified&&Number.isFinite(war.cd)"));
console.log("Cold-route war forecast, account/key/age invalidation, current war change, locked cycle, recovery guard and tentative stale marker passed.");

// Overdue projected actions and old post-return anchors must not remain cached.
assert.equal(reusableRailForecast(snap,"1","A",now+1001),false);
const ret={owner:"1",at:now+1000,deadline:null};
const returning={...snap,returnWindow:ret,rows:[{...training,returnForecast:{owner:"1",at:ret.at}}]};
assert.equal(reusableRailForecast(returning,"1","A",now,ret),true);
assert.equal(reusableRailForecast(returning,"1","A",now,null),false);
assert.equal(reusableRailForecast(returning,"1","A",now,{...ret,at:ret.at+1}),false);
assert.equal(reusableRailForecast(returning,"1","A",now,{...ret,deadline:ret.at}),false);
assert.equal(reusableRailForecast(snap,"1","A",now,ret),false);
assert.ok(crime.includes("rehab=currentRehabProposal(context,scheduled,now)"));
assert.ok(!crime.includes('rehabRows=snapshot.rows.filter'));

// An empty forecast still has an identity and may become viable at a changed ETA.
const empty={...returning,rows:[]};
assert.equal(reusableRailForecast(empty,"1","A",now,ret),true);
assert.equal(reusableRailForecast(empty,"1","A",now,null),false);
assert.equal(reusableRailForecast(empty,"1","A",now,{...ret,at:ret.at+1000}),false);
assert.equal(reusableRailForecast(empty,"1","A",now,{...ret,deadline:ret.at+3600000}),false);
assert.equal(reusableRailForecast({...snap,rows:[]},"1","A",now,ret),false);
assert.equal(railSchedule(now,null).snapshot.returnWindow,null);
