"use strict";
// Run from root: node docs/tests/quick-status.test.cjs
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const read=name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8");
const clock={formatDuration:s=>s<=0?"Ready":String(Math.ceil(s)),utcTime:()=>0};
const now=Date.UTC(2026,10,26,12),sec=x=>x/1000;
const state={identity:{id:1},fetchedAt:{icons:now,travel:now,races:now,cooldowns:now},errors:{},data:{icons:{icons:{drug:{description:"Battle stats reduced by 3% due to addiction"}}},travel:{travel:{destination:"Switzerland",time_left:1800}},races:{races:[{status:"open",title:"Race",schedule:{start:sec(now+3600000)}}]},cooldowns:{cooldowns:{drug:3600,booster:0,medical:90}}}};
const api={state,isConnected:()=>true,crimeVersion:()=>2},store={getItem:()=>null,setItem:()=>{}};
// Render markup with the same deterministic clock as the model assertions.
class FixtureDate extends Date{static now(){return now;}}
const reference=new Function("localStorage",read("guide-reference.js")+"\nreturn tornGuideReference;")(store);
const scheduler=new Function("tornGuideApi","localStorage",read("activity-scheduler.js")+"\nreturn tornActivityScheduler;")(api,store);
const t=new Function("tornTctClock","tornGuideApi","tornActivityScheduler","tornRightRail","tornRoadmap","localStorage","tornGuideReference","Date",read("tools-guide.js")+"\nreturn tornToolsGuide;")(clock,api,scheduler,{controls:()=>""},{activitiesOpen:()=>false},store,reference,FixtureDate);
const health=scheduler.addictionSnapshot(now);assert.equal(health.penalty,3);
let rows=t.quickStatusModel(state,health,now,now+60000),v=id=>rows.find(x=>x.id===id);
assert.equal(rows.length,5);assert.equal(rows.map(x=>x.id).join(","),"activity,addiction,drug,booster,medical");
for(const p of [0,1,2,3,4,5,6,10]){const row=t.quickStatusModel(state,{penalty:p,level:"normal"},now).find(x=>x.id==="addiction");assert.equal(row.tone,p>=5?"danger":p>0?"warning":"ready");}
assert.equal(t.quickStatusModel(state,{penalty:2,level:"restricted"},now).find(x=>x.id==="addiction").tone,"warning");assert.equal(v("addiction").value,"3% · 60");assert.equal(v("addiction").tone,"warning");
assert.equal(v("activity").value,"In flight - Switzerland 1800");assert.equal(v("activity").icon,"travel");assert.equal(v("activity").href,"#calendar");assert.equal(v("drug").value,"3600");assert.equal(v("booster").value,"Ready");
rows=t.quickStatusModel(state,health,now+60000);assert.equal(v("activity").value,"In flight - Switzerland 1740");assert.equal(v("drug").value,"3540");
rows=t.quickStatusModel(state,health,now+1801000);assert.equal(v("activity").value,"Verify arrival");assert.equal(v("addiction").value,"—");assert.equal(v("drug").tone,"stale");
state.errors.cooldowns="Unavailable";rows=t.quickStatusModel(state,health,now);assert.equal(v("drug").value,"—");
rows=t.quickStatusModel(state,health,now,null,false);assert.ok(rows.every(x=>x.id==="activity"?x.value==="Not Racing"&&x.tone==="unknown":x.value==="—"));
state.data.travel.travel={destination:"Torn",arrival_at:sec(now+3600000),time_left:3600};rows=t.quickStatusModel(state,health,now);assert.equal(v("activity").value,"Returning to Torn - 3600");
state.data.travel.travel={destination:"Torn",time_left:0};rows=t.quickStatusModel(state,health,now);assert.equal(v("activity").value,"Race starts - 3600");assert.equal(v("activity").icon,"racing");assert.equal(v("activity").href,"#racing");
state.data.races.races=[{status:"in_progress",title:"Race",schedule:{start:sec(now-60000),end:sec(now+120000)}}];rows=t.quickStatusModel(state,health,now);assert.equal(v("activity").value,"Racing - 120");
state.data.races.races[0].schedule.end=null;rows=t.quickStatusModel(state,health,now);assert.equal(v("activity").value,"Racing");
state.data.races.races=[];rows=t.quickStatusModel(state,health,now);assert.equal(v("activity").value,"Not Racing");assert.equal(v("activity").tone,"ready");
state.errors.travel="Unavailable";rows=t.quickStatusModel(state,health,now);assert.equal(v("activity").tone,"unknown");
delete state.errors.travel;
const markup=t.quickLinks("home");assert.ok(markup.includes('aria-controls="quick-tools-menu"')&&markup.includes('id="quick-tools-menu"')&&markup.includes("Manage bookmarks")&&markup.includes("Torn Report")&&!markup.includes("data-quick-status-refresh"));
assert.equal((markup.match(/data-quick-status="/g)||[]).length,5);assert.ok(markup.includes('data-quick-status="activity" data-status-icon="racing"'));
assert.ok(markup.includes('aria-expanded="false"'));
assert.ok(markup.indexOf('data-quick-status="activity"')<markup.indexOf('data-quick-status="addiction"'));
for(const id of ["activity","addiction","drug","booster","medical"]){const start=markup.indexOf('data-quick-status="'+id+'"'),end=markup.indexOf("</a>",start),node=markup.slice(start,end);assert.ok(node.includes("<svg")&&node.includes("<path d=\"M")||node.includes("<svg")&&node.includes("<path d=\"m"));assert.ok(!node.includes("&lt;path"));}
console.log("Quick status countdown, shared addiction, unknown/stale states and bookmark menu markup passed.");

state.data.travel.travel={destination:"Switzerland",time_left:5400};
rows=t.quickStatusModel(state,health,now+16*60000);
assert.equal(v("activity").tone,"stale");
assert.ok(!/cached|refresh to verify/i.test(v("activity").tip));
assert.ok(!/cached|refresh to verify/i.test(t.quickStatusModel({...state,errors:{}},health,now+16*60000).find(x=>x.id==="drug").tip));

// The travel status uses a recognizable horizontal swept-wing aircraft.
state.data.travel.travel={destination:"Switzerland",time_left:5400};
const flightMarkup=t.quickLinks("home");
const flightNode=flightMarkup.slice(flightMarkup.indexOf('data-quick-status="activity"'),flightMarkup.indexOf("</a>",flightMarkup.indexOf('data-quick-status="activity"')));
assert.ok(flightNode.includes('data-status-icon="travel"'));
assert.ok(flightNode.includes('<path d="M21.5 12c0-1.1-1.3-2-3-2H15L9 3H6.5L10 10H5L3.5 7H2l1.5 5L2 17h1.5L5 14h5l-3.5 7H9l6-7h3.5c1.7 0 3-.9 3-2Z"/>'));
assert.ok(!flightNode.includes('M17 21v-8'));
console.log("Replacement airplane SVG rendered in travel status.");
