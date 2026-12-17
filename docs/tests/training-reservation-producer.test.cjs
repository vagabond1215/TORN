"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n+".js"),"utf8");
const {producer,adapter}=new Function(["training-recovery","account-storage","inventory-planner","training-evidence-adapter","training-reservation-producer"].map(read).join("\n")+"\nreturn {producer:tornTrainingReservations,adapter:tornTrainingEvidence};")();
const now=Date.UTC(2026,11,17,12),id="123",started=now-60000,stamp=now-1000,copy=x=>JSON.parse(JSON.stringify(x));
const realNow=Date.now;Date.now=()=>now;
try{
const before={energy:120,happy:4200,drug:0,booster:0,stat:1005};
const candy={type:"candy",at:0,end:0,quantity:1,energy:null,before,after:{...before,happy:4225,booster:1800},reason:null};
const session={version:1,label:"Happy jump",source:"optimal-budget",stat:"Strength",statKey:"strength",budget:900,excludeOwned:true,confirmedSpend:0,
 periods:[1,7,28].map(days=>({days,gain:null,value:null,energy:null,costs:null})),drugRisk:false,started,index:0,actions:[candy],cycleSpend:900,
 notBefore:started,completed:{},manualConfirmations:{},timing:{xanaxCD:25200,ecstasyCD:12900,boosterCap:86400,candyCD:1800,dvdCD:21600},gym:{name:"Gym",energy:10},maxEnergy:150};
const src=data=>({playerId:id,at:stamp,origin:"API",cached:false,error:false,failure:false,coverage:"complete",data});
const event={id:"trip",kind:"travel",title:"Future trip",start:now+3600000,end:now+7200000,blocking:true,source:"manual"};
const target=(id,purpose,target)=>({id,purpose,target});
const original={playerId:id,record:{version:1,playerId:id,generation:2,bundle:{records:[{section:"training-session-review",value:JSON.stringify(session)},
 {section:"calendar-events",value:JSON.stringify([event])},{section:"activity-spend",value:"[]"}],markers:[],omitted:[],manifestRaw:"synthetic",lineageRaw:"synthetic"},trainingState:{kind:"active",stageRaw:null}},journalPending:false,
 sources:{bars:src({energy:120,cap:150,happy:4200,maxHappy:5000}),cooldowns:src({drug:0,booster:0}),battleStats:src({statKey:"strength",stat:1005}),refill:src({used:false}),
 profile:src({status:"okay"}),travel:src({home:true}),races:src({idle:true}),factionWars:src({ranked:null}),gym:src({name:"Gym",energy:10}),education:src({drugAllowed:true}),icons:src({drugAllowed:true,penalty:2}),
 inventory:src({category:"Candy",rows:[{item_id:1234,name:"Lollipop",quantity:10}]}),itemCatalog:src({rows:[{id:1234,name:"Lollipop",type:"Candy"},{id:206,name:"Xanax",type:"Drug"}]}),
 perks:src({drugAllowed:true,boosterCap:86400,candySeconds:1800,dvdSeconds:21600,effects:[{id:1234,happyGain:25}]})},
 workspace:{playerId:id,generation:2,key:"torn-guide:workspace:v1:inventory-reserves:"+id,raw:JSON.stringify({tab:"review",targets:[target(1234,"Training",3),target(1234,"Travel",2),target(206,"War",2)]})},
 coverage:{playerId:id,generation:2,started,index:0,domains:Object.fromEntries(["training","war","crime","travel","racing","rehab","events","oc","general"].map(k=>[k,{complete:true,at:stamp,claims:[],intervals:[]}]))}};
const claim=(id,itemId,quantity)=>({id,itemId,quantity});
original.coverage.domains.training.claims=[claim("t1",1234,2),claim("t2",1234,2)];
original.coverage.domains.travel.claims=[claim("p1",null,20)];
original.coverage.domains.travel.intervals=[{id:"linked-trip",kind:event.kind,start:event.start,end:event.end,calendarId:event.id}];
original.coverage.domains.racing.intervals=[{id:"race",kind:"racing",start:now+1800000,end:now+2400000,calendarId:null}];
let c=copy(original),clock=now,current=true;
const a=producer.create({read:()=>c,guard:()=>current,now:()=>clock}),prep=(reviewed=c)=>a.prepare(id,reviewed);
const reset=()=>{c=copy(original);clock=now;current=true;};
assert.throws(()=>producer.forProduction(),/not installed/);
assert.throws(()=>producer.create({}),/reader/);
const p=prep(),r=p.context.reservations;
assert.deepEqual(r,{playerId:id,generation:2,complete:true,intervals:[{id:"race",kind:"racing",start:now+1800000,end:now+2400000}],items:[{id:206,purpose:"War",quantity:2},{id:1234,purpose:"Training",quantity:4},{id:1234,purpose:"Travel",quantity:2}],points:20});
assert.equal(p.assertCurrent(),true);assert.equal(Object.isFrozen(r.items[0]),true);assert.deepEqual(c,original);
const intent={started,index:0,reason:"Review owned candy",attestedNoAdditionalActions:true,remaining:[candy],cycleSpend:900,itemId:1234};
const evidence=adapter.create({read:()=>p.context,guard:p.assertCurrent,now:()=>clock});
const candidate=evidence.prepare(id,p.context,intent,true);
assert.deepEqual(candidate.context.decision.resources.rawBalance,{observed:10,reserved:6});
assert.equal(candidate.context.decision.resources.item.owned,4);
assert.deepEqual(candidate.context.decision.policy.reservations,r.intervals);
assert.equal(candidate.assertCurrent(),true);
for(const mutate of [
 x=>x.playerId="456",x=>x.journalPending=true,x=>x.record.generation++,x=>x.record.bundle.omitted.push("calendar-events"),
 x=>x.record.bundle.markers.push("calendar-events"),x=>x.record.bundle.records=x.record.bundle.records.filter(r=>r.section!=="calendar-events"),
 x=>x.workspace.key+="guest",x=>x.workspace.generation++,x=>x.workspace.raw=null,x=>x.workspace.raw="{}",x=>x.workspace.raw="{",
 x=>x.workspace.raw=JSON.stringify({tab:"review",targets:[target(1234,"Training",3),target(1234,"Training",3)]}),
 x=>x.workspace.raw=JSON.stringify({tab:"review",targets:[target(99999,"Training",3)]}),
 x=>x.coverage.index++,x=>x.coverage.started++,x=>delete x.coverage.domains.rehab,x=>x.coverage.domains.rehab.complete=false,
 x=>x.coverage.domains.rehab.at=now-120001,x=>x.coverage.domains.rehab.at=now+1,
 x=>x.coverage.domains.rehab.claims=[claim("t1",1234,1)],
 x=>x.coverage.domains.training.claims.push(claim("overflow",1234,Number.MAX_SAFE_INTEGER)),
 x=>x.coverage.domains.training.claims.push(claim("bad",1234,0)),
 x=>x.coverage.domains.travel.intervals[0].calendarId=null,x=>x.coverage.domains.travel.intervals[0].end++,
 x=>x.coverage.domains.travel.intervals[0].calendarId="missing",
 x=>x.coverage.domains.racing.intervals[0].end=now-1,
 x=>x.coverage.domains.racing.intervals[0].kind="war",
 x=>x.coverage.domains.war.intervals=[{id:"war",kind:"war",start:now+1,end:now+2,calendarId:null}],
 x=>x.sources.factionWars.cached=true,x=>x.sources.itemCatalog.data.rows.push({id:206,name:"Other",type:"Drug"}),
 x=>x.record.bundle.records.find(r=>r.section==="calendar-events").value=JSON.stringify([{...event,id:"rehab",kind:"rehab",start:now-60000,end:now-1000,rehabBaseline:{count:2,cost:100,at:now-61000},recoveryReview:true}])
]){reset();mutate(c);assert.throws(()=>prep());}
reset();c.sources.factionWars.data.ranked={start:now+3600000,end:null};
assert.equal(prep().context.reservations.items.find(x=>x.id===206).quantity,4);assert.equal(prep().context.reservations.points,50);
c.coverage.domains.war.claims=[claim("w1",206,5),claim("w2",null,40)];assert.equal(prep().context.reservations.items.find(x=>x.id===206).quantity,5);
assert.equal(prep().context.reservations.points,60);
c.sources.factionWars.data.ranked={start:now+86400000,end:null};assert.equal(prep().context.reservations.points,60);
c.coverage.domains.war.claims=[];assert.equal(prep().context.reservations.points,20);
c.sources.itemCatalog.data.rows.push({id:999,name:"XANAX",type:"Drug"});assert.throws(()=>prep(),/Xanax/);
reset();const sameOutput=prep();c.workspace.raw=JSON.stringify({...JSON.parse(c.workspace.raw),query:"new"});assert.throws(()=>sameOutput.assertCurrent(),/changed/);
reset();const changed=prep();c.coverage.domains.training.claims[0].quantity++;assert.throws(()=>changed.assertCurrent(),/changed/);
reset();const expired=prep();clock=now+5001;assert.throws(()=>expired.assertCurrent(),/expired/);
reset();const old=prep();current=false;assert.throws(()=>old.assertCurrent(),/epoch/);
reset();c.coverage.domains.general.at=now-119999;assert.equal(prep().expiresAt,now+1);
reset();assert.throws(()=>prep({...c,playerId:"456"}),/changed/);
reset();const empty=JSON.parse(c.workspace.raw);empty.targets=[];c.workspace.raw=JSON.stringify(empty);
assert.equal(prep().context.reservations.items.find(x=>x.id===1234).quantity,4);
reset();const guarded=prep();const e=adapter.create({read:()=>guarded.context,guard:guarded.assertCurrent,now:()=>clock});
const rev=e.prepare(id,guarded.context,intent,true);c.workspace.raw=JSON.stringify({...JSON.parse(c.workspace.raw),query:"change"});assert.throws(()=>rev.assertCurrent(),/changed/);
reset();c.record.bundle.records.push({section:"inventory-reserve-targets",value:JSON.stringify({version:1,targets:[target(1234,"Travel",8)]})});
assert.throws(()=>prep(),/conflicts/);c.workspace=null;
assert.equal(prep().context.reservations.items.find(x=>x.id===1234&&x.purpose==="Travel").quantity,8);
c.record.bundle.markers.push("inventory-reserve-targets");assert.throws(()=>prep(),/deleted/);
reset();c.workspace=null;assert.throws(()=>prep(),/workspace/);
console.log("PASS reservation producer: explicit coverage, raw targets, distinct commitments, war floors, account/expiry guard and dormant adapter composition.");
}finally{Date.now=realNow;}
