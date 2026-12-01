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
assert.ok(markup.indexOf(">Use 49 Candy</button>")<markup.indexOf(">Refill Energy</button>")&&markup.indexOf(">Refill Energy</button>")<markup.indexOf(">Train · 150 E</button>"));
assert.ok(markup.includes("DRUG")&&markup.includes("BOOSTER")&&markup.includes("Medical cooldown"));
const flight=rr.find(e=>e.id==="rehab-proposal-out");
assert.equal(flight.title,"Fly to Switzerland");assert.equal(flight.end,now+6*H);assert.equal(flight.railColor,"flight");
const rehabPoint=rr.find(e=>e.id==="rehab-proposal-rehab");
assert.equal(rehabPoint.start,flight.end+60000);assert.equal(rehabPoint.end,rehabPoint.start);assert.equal(rehabPoint.railBar,false);
assert.ok(!sc.renderRailSchedule(rr,now,"agenda",24).includes("Later event"));
assert.ok(sc.renderRailSchedule(rr,now,"agenda",24,2).includes("Later event"));
assert.ok(!sc.render(rr,{now,full:true,view:"timeline"}).includes('data-activity-view="timeline"'));
console.log("Fixed zoom, compact ordered actions, flight arrival and independent Agenda range passed.");

assert.ok(markup.includes("Fly to Switzerland"));
assert.equal((markup.match(/class="rail-tree-action activity-training rail-color-event"/g)||[]).length,3);
assert.ok(!markup.includes("3 events"));
const nearby=sc.railEvents([{id:"a",kind:"personal",title:"First",start:now+H,end:now+H},{id:"b",kind:"personal",title:"Second",start:now+H+60000,end:now+H+60000}],now);
assert.equal((sc.renderRailSchedule(nearby,now).match(/class="rail-event-tree"/g)||[]).length,2);
console.log("Separate exact-time trees, individual action controls and Swiss flag with full destination details passed.");
const packed=sc.railDescriptorLayout(sc.railLayout(rr,now,24),now,480);
const flat=packed.trees.flatMap(t=>t.items);
assert.ok(flat.some(x=>x.side==="left")&&flat.some(x=>x.side==="right"));
for(let i=1;i<flat.length;i++){
  assert.ok(flat[i].at>=flat[i-1].at);
  assert.ok(flat[i].y>=flat[i-1].y+10);
  assert.ok(flat[i].side!==flat[i-1].side);
}
for(const side of ["left","right"]){
  const col=flat.filter(x=>x.side===side);
  for(let i=1;i<col.length;i++)assert.ok(col[i].y>=col[i-1].y+packed.rowHeight);
}
const pointGroup=packed.trees.find(t=>t.at===now+H).items.filter(x=>x.role==="point");
assert.deepEqual(pointGroup.map(x=>x.event.id),["c","r","t"]);
const flightBar=sc.railLayout(rr,now,24).bars.find(x=>x.event.id==="rehab-proposal-out");
assert.ok(Math.abs(flightBar.top*480/100-80)<1e-8);assert.ok(Math.abs((flightBar.top+flightBar.height)*480/100-120)<1e-8);
assert.ok(flat.every(x=>x.role==="point"));
assert.ok(!markup.includes('data-rail-role="start"')&&!markup.includes('data-rail-role="end"'));
assert.ok(markup.includes('--lane-offset:')&&markup.includes('class="rail-duration-label"'));
assert.ok(markup.includes("is-short"));
assert.equal(Math.abs(packed.laneOffset(2)-packed.laneOffset(0)),13);
assert.equal(packed.lanePosition(2)-packed.lanePosition(0),-1);
assert.equal(packed.centerWidth,packed.laneSlots*13+2);
assert.equal(sc.railDurationLabel({...flightBar,height:30},480).full,"Fly to 🇨🇭");
assert.ok(sc.railDurationLabel({...flightBar,height:30},480).text.includes("Fly to 🇨🇭"));
assert.equal(sc.railDurationLabel({...flightBar,height:0.1},480).text,"");
const onlyBars=sc.railEvents([],now,timers.filter(x=>["drug","booster","medical"].includes(x.id)));
assert.equal(sc.railDescriptorLayout(sc.railLayout(onlyBars,now),now,480).trees.length,0);
const crowded=sc.railEvents(Array.from({length:70},(_,i)=>({id:"dense-"+i,kind:"personal",title:"Action "+i,start:now+H,end:now+H})),now);
const dense=sc.railDescriptorLayout(sc.railLayout(crowded,now),now,480);
assert.ok(dense.labelHeight>480&&dense.trees[0].items.length===70);
assert.ok(sc.renderRailSchedule(crowded,now).includes('data-dense="true"'));
console.log("Two-sided chronological label packing, exact duration endpoints and dense overflow passed.");

const tagged=actions.slice(0,3).map(e=>({...e,cycleKey:"active-1",programLabel:"Max E"}));
const later={...tagged[0],id:"later-dose",sequence:3,start:now+2*H,end:now+2*H};
const different={...tagged[0],id:"other-cycle",cycleKey:"active-2",programLabel:"Happy Jump"};
const unrelated={id:"unrelated",kind:"personal",title:"Other event",start:now+H,end:now+H};
const grouped=sc.railEvents([tagged[2],different,tagged[0],unrelated,tagged[1],later],now);
const packedCycles=sc.railDescriptorLayout(sc.railLayout(grouped,now),now,480).trees.flatMap(t=>t.items);
const cycle=packedCycles.find(x=>x.event.railSteps);
assert.deepEqual(cycle.event.railSteps.map(e=>e.id),["c","r","t"]);
assert.equal(cycle.event.programLabel,"Max E");
assert.equal(packedCycles.filter(x=>x.role==="point").length,4);
assert.equal(grouped.length,6);
const cycleHtml=sc.renderRailSchedule(grouped,now);
assert.equal((cycleHtml.match(/class="rail-tree-action activity-training rail-color-event rail-cycle-label"/g)||[]).length,1);
assert.ok(cycleHtml.includes('<strong class="rail-cycle-program">Max E</strong>'));
assert.ok(cycleHtml.includes("Refill Energy with Points")&&cycleHtml.includes("Other event"));
assert.ok(!cycleHtml.includes(">Refill Energy</button>"));
assert.ok(sc.renderRailSchedule(grouped,now,"agenda").includes("Refill Energy with Points"));
const escaped=sc.renderRailSchedule(sc.railEvents(tagged.map(e=>({...e,programLabel:"<unsafe>"})),now),now);
assert.ok(escaped.includes("&lt;unsafe&gt;")&&!escaped.includes("<unsafe>"));
console.log("Same-cycle same-time grouping, program name, ordered popup, independent cycles/times and Agenda details passed.");

const flagRows=sc.railEvents([
  {id:"swiss-point",kind:"travel",title:"Fly to Switzerland",start:now+H,end:now+H},
  {id:"japan-point",kind:"travel",title:"Fly to Japan",start:now+2*H,end:now+2*H},
  {id:"unknown-point",kind:"travel",title:"Fly to Torn",start:now+3*H,end:now+3*H}
],now);
const flagHtml=sc.renderRailSchedule(flagRows,now);
assert.ok(flagHtml.includes('src="assets/flags/ch.svg" alt="Switzerland"'));
assert.ok(flagHtml.includes('src="assets/flags/jp.svg" alt="Japan"'));
assert.ok(flagHtml.includes("Fly to Torn"));
assert.ok(!flagHtml.includes("🇨🇭")&&!flagHtml.includes("🇯🇵"));
const flightHtml=sc.renderRailSchedule(rr,now);
assert.ok(flightHtml.includes('src="assets/flags/ch.svg"'));
assert.ok(flightHtml.includes("Fly to Switzerland"));
assert.ok(sc.renderRailSchedule(flagRows,now,"agenda").includes('src="assets/flags/ch.svg"'));
console.log("Local flag assets in point, duration and Agenda controls; full names retained.");

const detected=sc.railCooldownCaps({data:{cooldowns:{cooldowns:{booster_max:172800}},perks:{perks:{faction_perks:["Adds 2 hours of maximum medical cooldown"]}}}});
assert.equal(detected.booster.seconds,48*3600);assert.equal(detected.medical.seconds,8*3600);
assert.equal(detected.medical.estimated,false);
const perkCaps=sc.railCooldownCaps({data:{perks:{faction_perks:["Adds 24 hours of maximum booster cooldown","Adds 45 minutes of maximum medical cooldown"]}}});
assert.equal(perkCaps.booster.seconds,48*3600);assert.equal(perkCaps.medical.seconds,6.75*3600);
const base=sc.railCooldownCaps({errors:{cooldowns:"unavailable",perks:"unavailable"},data:{cooldowns:{booster_max:172800}}});
assert.equal(base.booster.seconds,24*3600);assert.equal(base.medical.seconds,6*3600);assert.ok(base.booster.estimated);
const capRows=sc.railEvents([],now,[{id:"booster",title:"Booster cooldown",at:now+30*H},{id:"medical",title:"Medical cooldown",at:now+4*H},{id:"drug",title:"Drug cooldown",at:now+5*H}],{kind:"jail",until:now+2*H},null,base);
const capLayout=sc.railLayout(capRows,now,24);
const boost=capLayout.bars.find(b=>b.event.railColor==="booster"),med=capLayout.bars.find(b=>b.event.railColor==="medical");
assert.equal(sc.railCooldownThreshold(boost.event).at,now+6*H+1000);
assert.ok(Math.abs(sc.railCooldownFill(boost,now,capLayout.end)-(6*H+1000)/(24*H)*100)<1e-8);
assert.equal(sc.railCooldownFill(med,now,capLayout.end),0);
assert.equal(sc.railCooldownFill(capLayout.bars.find(b=>b.event.railColor==="drug"),now,capLayout.end),null);
const exact={...med.event,end:now+6*H};
assert.equal(sc.railCooldownThreshold(exact).at,now+1000);
assert.equal(sc.railCooldownFill({...med,event:{...med.event,end:now+40*H}},now,capLayout.end),100);
const capHtml=sc.renderRailSchedule(capRows,now);
assert.ok(capHtml.includes("is-cumulative is-cap-estimate")&&capHtml.includes("--cap-fill:0.00000%")&&capHtml.includes("is-hard"));
assert.ok(capHtml.includes(">DRUG</span>")&&capHtml.includes(">JAIL</span>")&&capHtml.includes("Cooldown cap: 24h (estimated)")&&capHtml.includes("Full cooldown ends"));
assert.equal(sc.railDescriptorLayout(capLayout,now,480).trees.length,0);
console.log("Account cap detection, strict boundary, filled/outlined clipping, hard restrictions and cap details passed.");

const compactRows=sc.railEvents([...tagged,
  {id:"virus-point",kind:"collection",title:"Virus processing",start:now+H+1000,end:now+H+1000},
  {id:"decay-point",kind:"health",title:"Natural addiction decay",start:now+H+2000,end:now+H+2000},
  {id:"virus-done",kind:"collection",title:"Current virus completes",start:now+H+3000,end:now+H+3000}
],now);
const compactHtml=sc.renderRailSchedule(compactRows,now);
assert.ok(compactHtml.includes('>VIRUS</button>')&&compactHtml.includes('>Addiction ↓</button>'));
assert.ok(compactHtml.includes('<span class="rail-cycle-line">Training</span><span class="rail-cycle-line">Cycle</span>'));
assert.ok(compactHtml.includes("Natural addiction decay")&&compactHtml.includes("Virus processing"));
const compactPack=sc.railDescriptorLayout(sc.railLayout(compactRows,now),now,480).trees.flatMap(t=>t.items);
assert.equal(compactPack.find(x=>x.event.railSteps).height,28);
for(const side of ["left","right"]){
  const col=compactPack.filter(x=>x.side===side);
  for(let i=1;i<col.length;i++)assert.ok(col[i].y>=col[i-1].y+col[i-1].height);
}
console.log("Compact virus/addiction labels and collision-safe two-line cycle marker passed.");

const edgeNow=now+7*60000,edgeHtml=sc.renderRailSchedule(sc.railEvents([
  {id:"p1",kind:"personal",title:"Left",start:edgeNow+H,end:edgeNow+H},
  {id:"p2",kind:"health",title:"Right",start:edgeNow+H,end:edgeNow+H},
  {id:"p3",kind:"training",title:"Third",start:edgeNow+H,end:edgeNow+H}
],edgeNow),edgeNow,"timeline",12);
assert.equal((edgeHtml.match(/class="rail-time-ruler is-(left|right)"/g)||[]).length,2);
assert.equal((edgeHtml.match(/class="rail-time-tick is-hour"/g)||[]).length,24);
assert.equal((edgeHtml.match(/class="rail-time-tick is-half"/g)||[]).length,24);
assert.equal((edgeHtml.match(/class="rail-time-tick is-quarter"/g)||[]).length,48);
assert.ok(edgeHtml.includes('data-tick-at="'+(now+H/4)+'"'));
assert.equal((edgeHtml.match(/class="rail-edge-hash is-left"/g)||[]).length,1);
assert.equal((edgeHtml.match(/class="rail-edge-hash is-right"/g)||[]).length,1);
assert.ok(edgeHtml.includes('style="--anchor-y:40px"'));
assert.ok(!edgeHtml.includes('class="rail-time-anchor"')&&!edgeHtml.includes('class="rail-tree-spine"'));
assert.ok(edgeHtml.indexOf(">Left</button>")<edgeHtml.indexOf(">Right</button>")&&edgeHtml.indexOf(">Right</button>")<edgeHtml.indexOf(">Third</button>"));
assert.equal((sc.renderRailSchedule([],edgeNow,"timeline",48).match(/class="rail-time-tick is-hour"/g)||[]).length,96);
console.log("Dual quarter-hour edge rulers, exact colored same-side hashes and chronological controls passed.");

const guideRows=sc.railEvents([],now,[
  {id:"booster",title:"Booster cooldown",at:now+30*H},
  {id:"medical",title:"Medical cooldown",at:now+4*H},
  {id:"drug",title:"Drug cooldown",at:now+5*H}
],null,null,base);
const guideLayout=sc.railLayout(guideRows,now,24),guidePack=sc.railDescriptorLayout(guideLayout,now,480);
const guides=sc.railEdgeGuides(guideLayout,guidePack,now,480);
const marks=guides.flatMap(g=>g.marks.map(m=>({...m,at:g.at,side:g.side,anchor:g.anchor})));
assert.equal(marks.filter(m=>m.role==="start").length,3);
const boosterMarks=marks.filter(m=>m.event.railColor==="booster");
assert.equal(boosterMarks.find(m=>m.role==="threshold").at,now+6*H+1000);
assert.equal(boosterMarks.find(m=>m.role==="clipped-end").at,now+24*H);
assert.ok(boosterMarks.every(m=>m.side===boosterMarks[0].side));
assert.equal(marks.find(m=>m.role==="end"&&m.event.railColor==="medical").anchor,80);
assert.equal(marks.filter(m=>m.role==="threshold").length,1);
const guideHtml=sc.renderRailSchedule(guideRows,now);
assert.ok(guideHtml.includes('data-guide-roles="threshold"')&&guideHtml.includes('data-guide-roles="clipped-end" data-clipped="true"'));
const late=sc.railEvents([{id:"late",kind:"personal",title:"Late",start:now+24*H-60000,end:now+24*H-60000}],now);
const latePack=sc.railDescriptorLayout(sc.railLayout(late,now),now,480);
assert.ok(latePack.trees[0].items[0].y>latePack.trees[0].anchor&&latePack.labelHeight>480);
assert.ok(flat.every(item=>item.y>=item.anchor+2));
const joined=sc.railEvents([{id:"same",kind:"personal",title:"Same time",start:now+H,end:now+H},{id:"bar",kind:"health",title:"Restriction",start:now+H,end:now+2*H,blocking:true}],now);
const jl=sc.railLayout(joined,now),jp=sc.railDescriptorLayout(jl,now,480);
assert.ok(sc.railEdgeGuides(jl,jp,now,480).some(g=>g.marks.some(m=>m.role==="point")&&g.marks.some(m=>m.role==="start")));
console.log("Exact same-side point, start/end, cap and clipped guides; labels below anchors; coincident guides passed.");

// Real proposal: display a short stop without reducing the approved reservation.
const s=sc.settings(),trip=sc.rehabWindow({now,health:{level:"recommended",penalty:4},manual:[],travelAvailable:true,s});
const proposal=sc.schedule({now,rehab:trip,manual:[]}).find(e=>e.id==="rehab-proposal");
assert.equal(proposal.end,trip.end);assert.equal(proposal.returnStart-proposal.arrival,120000);
assert.equal(proposal.end-proposal.tripEnd,(s.rehabMinutes-2)*60000);
const itinerary=sc.railEvents([proposal],now),outbound=itinerary.find(e=>e.id.endsWith("-out")),stop=itinerary.find(e=>e.railRehabStop),inbound=itinerary.find(e=>e.id.endsWith("-back"));
assert.equal(stop.start,outbound.end+60000);assert.equal(inbound.start,stop.start+60000);assert.equal(inbound.end,proposal.tripEnd);
assert.equal(inbound.railReservedUntil,proposal.end);assert.ok(!stop.railBar);
for(const hours of [12,24,36,48]){
  const lay=sc.railLayout(itinerary,now,hours),pack=sc.railDescriptorLayout(lay,now,Math.max(480,hours*20));
  assert.equal(pack.trees.flatMap(t=>t.items).find(x=>x.event.railRehabStop).side,"right");
  const marks=sc.railEdgeGuides(lay,pack,now,480).flatMap(g=>g.marks.map(m=>({...m,side:g.side,at:g.at})));
  assert.ok(marks.filter(m=>m.event.railColor==="flight").every(m=>m.side==="left"));
  assert.ok(marks.some(m=>m.event.railRehabStop&&m.side==="right"&&m.at===stop.start));
  const html=sc.renderRailSchedule(itinerary,now,"timeline",hours);
  assert.ok(html.includes("Rehab &amp; stock up")&&html.includes("&amp; stock up</span>")&&html.includes("Scheduling reservation until")&&html.includes("do not wait"));
}
const agenda=sc.renderRailSchedule(itinerary,now,"agenda");assert.ok(agenda.includes("Rehab &amp; stock up")&&agenda.includes("Scheduling reservation until"));
const mixed=sc.railEvents([proposal,{id:"other",kind:"personal",title:"Other",start:stop.start-1,end:stop.start-1},{id:"after",kind:"personal",title:"After",start:stop.start+1,end:stop.start+1}],now);
const mixedPack=sc.railDescriptorLayout(sc.railLayout(mixed,now),now,480).trees.flatMap(t=>t.items);
for(const side of ["left","right"]){const col=mixedPack.filter(x=>x.side===side);for(let i=1;i<col.length;i++)assert.ok(col[i].y>=col[i-1].y+col[i-1].height);}
console.log("Two-minute proposed itinerary, separate rehab point and flight guides, full reservation preserved, Agenda and label collision passed.");

const manyBars=sc.railEvents(Array.from({length:12},(_,i)=>({id:"parallel-"+i,kind:"health",title:"Parallel "+i,start:now,end:now+2*H,blocking:true})),now);
const manyLayout=sc.railLayout(manyBars,now,12),manyPack=sc.railDescriptorLayout(manyLayout,now,480);
assert.equal(manyLayout.laneCount,12);assert.equal(manyPack.laneSlots,12);
assert.equal(new Set(manyLayout.bars.map(b=>manyPack.lanePosition(b.lane))).size,12);
const manyMarkup=sc.renderRailSchedule(manyBars,now,"timeline",12);
assert.ok(manyMarkup.includes('data-duration-lanes="12"')&&manyMarkup.includes('--lane-slots:12')&&manyMarkup.includes('--lane-position:'));
assert.equal((manyMarkup.match(/class="rail-time-bar /g)||[]).length,12);
console.log("Tightly packed duration geometry and responsive lane contract passed.");

// Actual outbound flight takes precedence over the earlier proposal.
const liveApi={state:{identity:{id:1},data:{travel:{travel:{destination:"Switzerland",time_left:5400}},icons:{icons:{addiction:{description:"Battle stats reduced by 4% due to addiction"}}}},fetchedAt:{travel:now,icons:now},errors:{}}};
const liveSc=new Function("tornGuideApi","localStorage",fs.readFileSync(path.join(__dirname,"..","activity-scheduler.js"),"utf8")+"\nreturn tornActivityScheduler;")(liveApi,{getItem:()=>null});
const liveRows=()=>liveSc.railEvents([proposal],now,[{id:"flight",at:now+5400000,title:"Travel arrival"}]);
let live=liveRows(),flightLive=live.find(x=>x.id==="api-flight"),rehabLive=live.find(x=>x.id==="live-switzerland-rehab"),backLive=live.find(x=>x.id==="live-switzerland-return");
assert.equal(flightLive.title,"Fly to Switzerland");assert.equal(flightLive.end,now+5400000);assert.equal(rehabLive.start,flightLive.end+60000);assert.equal(backLive.start,flightLive.end+120000);assert.equal(backLive.end-backLive.start,Math.floor(Math.ceil(2*166*1.03)/2)*60000);
assert.ok(!live.some(x=>x.id.startsWith("rehab-proposal")));assert.equal(live.filter(x=>x.id==="api-flight").length,1);
const liveHtml=liveSc.renderRailSchedule(live,now,"timeline",12);assert.ok(liveHtml.includes("is-flagged")&&liveHtml.includes("rail-duration-text")&&liveHtml.includes("Addiction penalty: 4%"));
liveApi.state.data.travel.travel={destination:"Torn",time_left:3600};live=liveRows();assert.equal(live.find(x=>x.id==="api-flight").title,"Fly to Torn");assert.ok(!live.some(x=>x.id==="live-switzerland-rehab"||x.id==="live-switzerland-return"));
liveApi.state.data.travel.travel={destination:"Japan",time_left:3600};assert.ok(liveRows().some(x=>x.railRehabStop?.destination==="Japan"&&x.railRehabStop.needsRehab===false));
liveApi.state.data.travel.travel={destination:{name:"Switzerland"},arrival_at:(now+5400000)/1000};assert.ok(liveRows().some(x=>x.railRehabStop));
liveApi.state.data.icons.icons={};assert.ok(!liveRows().some(x=>x.id==="live-switzerland-rehab"));assert.ok(liveRows().some(x=>x.id==="live-switzerland-shopping"));
liveApi.state.data.icons.icons={addiction:{description:"Battle stats reduced by 4% due to addiction"}};
liveApi.state.data.travel.travel={destination:"Switzerland",time_left:0};liveApi.state.data.profile={profile:{status:{state:"Abroad"}}};liveApi.state.fetchedAt.profile=now;assert.ok(liveRows().some(x=>x.railRehabStop?.abroad));
liveApi.state.data.profile.profile.status.state="Okay";assert.ok(!liveRows().some(x=>x.id==="live-switzerland-rehab"));
liveApi.state.data.profile.profile.status.state="Traveling";liveApi.state.data.travel.travel={destination:"Switzerland",time_left:10};const expired=liveSc.railEvents([],now+11000);assert.ok(expired.some(x=>x.id==="live-flight-verify")&&!expired.some(x=>x.railRehabStop));
liveApi.state.data.travel.travel={destination:"Switzerland",time_left:5400};liveApi.state.fetchedAt.icons=now-60*60000;assert.ok(liveRows().find(x=>x.railRehabStop)?.stale);
liveApi.state.errors.icons="Unavailable";assert.ok(!liveRows().some(x=>x.id==="live-switzerland-rehab"));assert.ok(liveRows().some(x=>x.id==="live-switzerland-shopping"));
console.log("Live flight supersedes proposal; positive addiction, minimal stop, returning/other country, zero addiction, confirmed abroad, stale evidence and expiry safeguards passed.");

// Conditional return forecast: a projected home arrival is not an actual
// arrival or an authorization to advance any retained training session.
liveApi.state.errors={};liveApi.state.fetchedAt.icons=now;
liveApi.state.data.travel.travel={destination:"Switzerland",time_left:5400};
liveApi.state.data.profile.profile.status.state="Traveling";
const win=liveSc.trainingReturnWindow(liveApi.state,now,null,[]);
assert.ok(win&&win.at>now+5400000);assert.equal(win.owner,"1");
const prior=liveSc.railLiveTravel(liveApi.state,now).rows.find(x=>x.id==="live-switzerland-return");
assert.equal(win.at,prior.end);
assert.equal(liveSc.trainingReturnWindow(liveApi.state,now,null,[{id:"held",kind:"personal",title:"Held",blocking:true,start:now,end:win.at+60000}]),null);
assert.equal(liveSc.trainingReturnWindow(liveApi.state,now,{stale:true},[]),null);
const cutoff=liveSc.trainingReturnWindow(liveApi.state,now,null,[{id:"future",kind:"war",title:"War",blocking:true,start:win.at+H,end:win.at+2*H}]);assert.equal(cutoff.deadline,win.at+H);
const forecast={id:"return-train",kind:"training",title:"Gym training",start:win.at,end:win.at,source:"Post-travel training forecast",returnForecast:{at:win.at,owner:"1"}};
assert.ok(liveSc.railEvents([forecast],now).some(x=>x.id===forecast.id));
assert.ok(!liveSc.railEvents([{...forecast,returnForecast:{at:win.at,owner:"2"}}],now).some(x=>x.id===forecast.id));
const bar={current:100,maximum:150,interval:600,step:5,until:60};
const inputs={now,energy:bar,happy:{...bar,current:200},drug:7200,booster:200,refillUsed:true,criticalIssues:["Player traveling","Perks stale"],account:{reason:"Player traveling"}};
const projected=liveSc.trainingReturnInputs(inputs,now+H);
assert.equal(projected.now,now+H);assert.equal(projected.energy.current,130);assert.equal(projected.happy.current,150);assert.equal(projected.drug,3600);assert.equal(projected.booster,0);assert.deepEqual(projected.criticalIssues,["Perks stale"]);assert.equal(inputs.energy.current,100);
assert.equal(liveSc.trainingReturnInputs({...inputs,drug:null},now+H).drug,null);
liveApi.state.data.travel.travel={destination:"Torn",time_left:7200};
assert.equal(liveSc.trainingReturnWindow(liveApi.state,now,null,[]).at,now+2*H);
assert.ok(!liveSc.railEvents([forecast],now).some(x=>x.id===forecast.id));
liveApi.state.data.travel.travel={destination:"Japan",time_left:3600};assert.ok(liveSc.trainingReturnWindow(liveApi.state,now,null,[]).at>now+H);
console.log("Post-travel forecast anchors, projected inputs, reservation/war gating and stale itinerary rejection passed.");

for(const [name,standard] of [["Mexico",24],["Cayman Islands",33],["Canada",39],["Hawaii",127],["UK",151],["Argentina",158],["Switzerland",166],["Japan",213],["China",229],["UAE",257],["South Africa",282]])assert.equal(liveSc.travelRoute(name,"standard").minutes,standard);
assert.equal(liveSc.travelRoute("constructor","standard"),null);assert.equal(liveSc.travelRoute("Mexico","unknown"),null);
const routeSettings={...liveSc.settings(),travel:"standard",rehabMinutes:30};
assert.deepEqual(liveSc.travelOpportunities(now,now+H,routeSettings),[]);
assert.deepEqual(liveSc.travelOpportunities(now,now+2*H,routeSettings).map(x=>x.destination),["Mexico","Cayman Islands","Canada"]);
assert.equal(liveSc.travelOpportunities(now,now+24*H,routeSettings).length,11);
assert.equal(liveSc.travelOpportunities(now,Infinity,routeSettings).length,0);
liveApi.state.data.travel.travel={destination:"Switzerland",time_left:5400};
for(const p of [0,1,2,3,4,5]){liveApi.state.data.icons.icons={addiction:{description:"Battle stats reduced by "+p+"% due to addiction"}};const rows=liveRows();assert.equal(rows.some(x=>x.id==="live-switzerland-rehab"),p>0);assert.ok(rows.some(x=>x.railReturnForecast));}
console.log("Eleven destination timing estimates, conservative fit, generic return, and preventive rehab threshold passed.");

// Suppress the redundant cached-evidence travel popup label, not the underlying stale state.
const staleTravel={id:"cached-flight-popup",kind:"travel",title:"Fly to Torn",start:now,end:now+H,source:"Forecast",stale:true,railBar:true,railColor:"flight"};
const cachedMarkup=sc.renderRailSchedule([staleTravel],now,"timeline",12);
assert.ok(cachedMarkup.includes("Fly to Torn"));
assert.ok(!cachedMarkup.includes("Cached evidence · verify status"));

// Dedicated rehab travel requires >=3%; opportunistic Swiss rehab requires
// any positive known penalty, including already-abroad observations.
for(const p of [0,1,2,3,4,5]){
  const h=liveSc.addiction(true,["Reduced by "+p+"% due to addiction"],liveSc.settings());
  assert.equal(!!liveSc.rehabWindow({now,health:h,manual:[],travelAvailable:true}),p>=3);
}
liveApi.state.data.travel.travel={destination:"Switzerland",time_left:0};
liveApi.state.data.profile.profile.status.state="Abroad";
liveApi.state.fetchedAt.profile=now;
liveApi.state.data.icons.icons={addiction:{description:"Battle stats reduced by 1% due to addiction"}};
assert.ok(liveRows().some(x=>x.id==="live-switzerland-rehab"&&x.railRehabStop.abroad));
liveApi.state.data.travel.travel={destination:"Switzerland",time_left:5400};
liveApi.state.data.profile.profile.status.state="Traveling";
liveApi.state.cachedSources={travel:true,icons:true};
const cachedRows=liveRows();
assert.ok(cachedRows.find(x=>x.id==="api-flight").stale);
assert.ok(cachedRows.some(x=>x.id==="live-switzerland-rehab"));
for(const view of ["timeline","agenda"]){
  const markup=liveSc.renderRailSchedule(cachedRows,now,view,12);
  assert.ok(!/Cached API|Cached evidence|verify flight|Last known addiction|Verify before acting/.test(markup));
}
assert.ok(!cachedMarkup.includes("is-review"));
console.log("Separate rehab thresholds and quiet stale presentation; freshness retained.");
