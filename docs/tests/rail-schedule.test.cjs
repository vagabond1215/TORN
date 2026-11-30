"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const sc=new Function("tornGuideApi","localStorage",fs.readFileSync(path.join(__dirname,"..","activity-scheduler.js"),"utf8")+"\nreturn tornActivityScheduler;")({state:{identity:{id:1}}},{getItem:()=>null});
const H=3600000,D=24*H,now=Date.UTC(2026,10,30,8);
const list=[{id:"education-long",kind:"education",title:"Long course",start:now-2*D,end:now+12*D},{id:"manual",kind:"personal",title:"<planned>",start:now+H,end:now+3*H,blocking:true,source:"manual"},{id:"x",kind:"training",title:"Xanax forecast",start:now+4*H,end:now+4*H,drugCooldownSeconds:8*3600},{id:"api-drug",kind:"health",title:"duplicate",start:now+5*H,end:now+5*H}];
const timers=[{id:"drug",title:"Drug cooldown",at:now+5*H},{id:"booster",title:"Booster cooldown",at:now+10*H},{id:"medical",title:"Medical cooldown",at:now+H/2},{id:"education",title:"Education completes",at:now+12*D},{id:"virus",title:"Virus completes",at:now+2*H}];
const rows=sc.railEvents(list,now,timers,{kind:"hospital",until:now+H});
assert.equal(rows.filter(x=>x.id==="api-drug").length,1);
assert.ok(rows.find(x=>x.id==="rail-hospital").railBar);
assert.ok(!rows.find(x=>x.id==="education-long").railBar);
assert.ok(!rows.find(x=>x.id==="api-virus").railBar);
const layout=sc.railLayout(rows,now,24);
assert.equal(layout.bars.find(x=>x.event.id==="api-drug").height,5/24*100);
assert.ok(layout.laneCount>=4);
assert.ok(layout.bars.some(x=>x.event.id==="timeline-drug-x"));
assert.ok(!layout.pins.some(x=>x.event.id==="education-long"));
const html=sc.renderRailSchedule(rows,now);
assert.ok(html.includes("rail-time-bar")&&html.includes("rail-event-tree")&&html.includes("&lt;planned&gt;")&&!html.includes("<planned>"));
assert.ok(html.includes("data-activity-timeline-popup")&&!html.includes("Beyond visible"));
assert.ok(sc.renderRailSchedule(rows,now,"timeline",12).includes("--height:480px"));
assert.ok(sc.renderRailSchedule(rows,now,"timeline",24).includes("--height:480px"));
assert.ok(sc.renderRailSchedule(rows,now,"agenda").includes("Virus completes"));
console.log("Rail schedule: duration/end classification, concurrent lanes, projected drug, exact time geometry, escaped details, range views passed.");

const actions=[
{id:"c",kind:"training",title:"Candy × 49",action:"candy",quantity:49,sequence:0,start:now+H,end:now+H,source:"Active training cycle"},
{id:"r",kind:"training",title:"Energy refill",action:"refill",sequence:1,start:now+H,end:now+H,source:"Active training cycle"},
{id:"t",kind:"training",title:"Gym training · 150 E",action:"train",energy:150,sequence:2,start:now+H,end:now+H,source:"Active training cycle"},
{id:"later",kind:"collection",title:"Later event",start:now+30*H,end:now+30*H},
{id:"rehab-proposal",kind:"rehab",title:"Switzerland rehab",start:now+4*H,end:now+10*H,arrival:now+6*H,returnStart:now+8*H,source:"Proposal · not booked"}
];
const rr=sc.railEvents([actions[2],actions[0],actions[1],...actions.slice(3)],now,timers.filter(x=>x.id!=="virus"));
const markup=sc.renderRailSchedule(rr,now);
assert.ok(!markup.includes("Training Cycle · TCT")&&markup.includes("Use 49 Candy")&&markup.includes("Refill Energy with Points")&&markup.includes("Train · 150 E"));
assert.ok(markup.indexOf("Use 49 Candy")<markup.indexOf("Refill Energy with Points")&&markup.indexOf("Refill Energy with Points")<markup.indexOf("Train · 150 E"));
assert.ok(markup.includes("Drug CD")&&markup.includes("Booster CD")&&markup.includes("Medical CD"));
const flight=rr.find(e=>e.id==="rehab-proposal-out");
assert.equal(flight.title,"Fly to Switzerland");assert.equal(flight.end,now+6*H);assert.equal(flight.railColor,"flight");
assert.equal(rr.find(e=>e.id==="rehab-proposal-rehab").start,flight.end);
assert.ok(!sc.renderRailSchedule(rr,now,"agenda",24).includes("Later event"));
assert.ok(sc.renderRailSchedule(rr,now,"agenda",24,2).includes("Later event"));
assert.ok(!sc.render(rr,{now,full:true,view:"timeline"}).includes('data-activity-view="timeline"'));
console.log("Fixed zoom, compact ordered actions, flight arrival and independent Agenda range passed.");

assert.ok(markup.includes("Fly to 🇨🇭")&&markup.includes("Fly to Switzerland"));
assert.equal((markup.match(/class="rail-tree-action activity-training"/g)||[]).length,3);
assert.ok(!markup.includes("3 events"));
const nearby=sc.railEvents([{id:"a",kind:"personal",title:"First",start:now+H,end:now+H},{id:"b",kind:"personal",title:"Second",start:now+H+60000,end:now+H+60000}],now);
assert.equal((sc.renderRailSchedule(nearby,now).match(/class="rail-event-tree"/g)||[]).length,2);
console.log("Separate exact-time trees, individual action controls and Swiss flag with full destination details passed.");