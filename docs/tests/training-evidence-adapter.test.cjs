"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n+".js"),"utf8");
const adapter=new Function(["training-recovery","inventory-planner","training-evidence-adapter"].map(read).join("\n")+"\nreturn tornTrainingEvidence;")();
const now=Date.UTC(2026,11,17,12),id="123",started=now-60000,stamp=now-1000;
const copy=x=>JSON.parse(JSON.stringify(x));
const before={energy:120,happy:4200,drug:0,booster:0,stat:1005};
const candy={type:"candy",at:0,end:0,quantity:1,energy:null,before,after:{...before,happy:4225,booster:1800},reason:null};
const session={version:1,label:"Happy jump",source:"optimal-budget",stat:"Strength",statKey:"strength",budget:900,excludeOwned:true,confirmedSpend:0,
 periods:[1,7,28].map(days=>({days,gain:null,value:null,energy:null,costs:null})),drugRisk:false,started,index:0,actions:[candy],cycleSpend:900,
 notBefore:started,completed:{},manualConfirmations:{},timing:{xanaxCD:25200,ecstasyCD:12900,boosterCap:86400,candyCD:1800,dvdCD:21600},gym:{name:"Gym",energy:10},maxEnergy:150};
const src=data=>({playerId:id,at:stamp,origin:"API",cached:false,error:false,failure:false,coverage:"complete",data});
const original={playerId:id,record:{version:1,playerId:id,generation:2,bundle:{records:[{section:"training-session-review",value:JSON.stringify(session)},{section:"calendar-events",value:"[]"},{section:"focus",value:JSON.stringify({odRisk:"medium"})},{section:"calendar-settings",value:JSON.stringify({restrict:5})}],markers:[]},trainingState:{kind:"active",stageRaw:null}},journalPending:false,
 sources:{bars:src({energy:120,cap:150,happy:4200,maxHappy:5000}),cooldowns:src({drug:0,booster:0}),battleStats:src({statKey:"strength",stat:1005}),refill:src({used:false}),
 profile:src({status:"okay"}),travel:src({home:true}),races:src({idle:true}),factionWars:src({ranked:null}),gym:src({name:"Gym",energy:10}),education:src({drugAllowed:true}),icons:src({drugAllowed:true,penalty:2}),
 inventory:src({category:"Candy",rows:[{item_id:1234,name:"Lollipop",quantity:5}]}),itemCatalog:src({rows:[{id:1234,name:"Lollipop",type:"Candy"}]}),
 perks:src({drugAllowed:true,boosterCap:86400,candySeconds:1800,dvdSeconds:21600,effects:[{id:1234,happyGain:25}]}),money:src({points:60})},
 reservations:{playerId:id,generation:2,complete:true,intervals:[],items:[{id:1234,purpose:"War",quantity:2}],points:30}};
const intent={started,index:0,reason:"Review owned candy",attestedNoAdditionalActions:true,remaining:[candy],cycleSpend:900,itemId:1234};
let c=copy(original),clock=now,current=true;
const a=adapter.create({read:()=>c,guard:()=>current,now:()=>clock});
const prep=(i=intent,approved=true,reviewed=c)=>a.prepare(id,reviewed,i,approved);
const reset=()=>{c=copy(original);clock=now;current=true;};
assert.throws(()=>adapter.forProduction(),/not installed/);
assert.throws(()=>adapter.create({}),/reader/);
const candidate=prep(),d=candidate.context.decision;
assert.equal(d.resources.item.owned,3);assert.deepEqual(d.resources.rawBalance,{observed:5,reserved:2});assert.equal(d.resources.item.id,1234);assert.equal(d.resources.item.happyGain,25);
assert.deepEqual(d.resources.sources,{inventory:stamp,itemCatalog:stamp,perks:stamp});
assert.equal(d.sample.sample.barAt,stamp);assert.equal(candidate.expiresAt,now+5000);assert.equal(candidate.assertCurrent(),true);
assert.equal(Object.isFrozen(d.resources.item),true);assert.deepEqual(c,original);assert.equal(Object.hasOwn(d,"itemId"),false);
for(const key of Object.keys(original.sources).filter(k=>k!=="money")){
 for(const patch of [{cached:true},{error:true},{failure:true},{coverage:"partial"},{origin:"Companion"},{playerId:"456"},{at:now+1},{at:now-120001},{at:started-1}]){
  reset();Object.assign(c.sources[key],patch);assert.throws(()=>prep(),/source/);
 }
 reset();delete c.sources[key];assert.throws(()=>prep(),/source/);
}
for(const mutate of [
 x=>x.playerId="456",x=>x.journalPending=true,x=>x.record.trainingState.kind="held",x=>x.record.generation++,
 x=>x.reservations.complete=false,x=>x.reservations.playerId="456",x=>x.reservations.points=-1,
 x=>x.reservations.items.push({...x.reservations.items[0]}),x=>x.reservations.items[0].quantity=5,
 x=>x.sources.inventory.data.rows.push({...x.sources.inventory.data.rows[0]}),x=>x.sources.inventory.data.rows[0].equipped=true,
 x=>x.sources.inventory.data.rows[0].name="Other",x=>x.sources.inventory.data.rows[0].quantity=0,
 x=>x.sources.itemCatalog.data.rows.push({...x.sources.itemCatalog.data.rows[0]}),
 x=>x.sources.itemCatalog.data.rows.push({id:999,name:"Lollipop",type:"Candy"}),
 x=>x.sources.perks.data.effects=[],x=>x.sources.perks.data.effects[0].happyGain=50,
 x=>x.sources.perks.data.boosterCap=1,x=>x.sources.perks.data.candySeconds=1,
 x=>x.sources.profile.data.status="hospital",x=>x.sources.travel.data.home=false,x=>x.sources.races.data.idle=false,
 x=>x.sources.gym.data.energy=5,x=>x.sources.battleStats.data.statKey="speed",x=>x.sources.bars.at=stamp-6000,
 x=>x.sources.refill.data.used=true,x=>x.reservations.intervals=[{id:"war",kind:"war",start:now-1000,end:now+1000}],
 x=>x.record.bundle.markers.push("calendar-events")
]){reset();mutate(c);assert.throws(()=>prep());}
reset();assert.throws(()=>prep(intent,false),/approval|intent/);assert.throws(()=>prep({...intent,resources:d.resources}),/intent/);
assert.throws(()=>prep({...intent,itemId:999}),/identity/);
assert.throws(()=>prep({...intent,index:1}),/index/);
assert.throws(()=>prep({...intent,remaining:[{...candy,after:{...candy.after,happy:5000}}]}),/projection/);
assert.throws(()=>prep(intent,true,{...c,playerId:"456"}),/context/);
const planned=prep({...intent,advisory:[{type:"xanax",at:now+300000,quantity:1}]});
assert.equal(planned.context.decision.advisory.length,1);assert.equal(planned.context.decision.remaining.length,1);
current=false;assert.throws(()=>planned.assertCurrent(),/epoch/);reset();
const stale=prep();c.sources.inventory.data.rows[0].quantity--;assert.throws(()=>stale.assertCurrent(),/context/);reset();
const changed=prep();c.reservations.items[0].quantity++;assert.throws(()=>changed.assertCurrent(),/context/);reset();
const expired=prep();clock=now+5001;assert.throws(()=>expired.assertCurrent(),/expired/);reset();
const refill={...candy,type:"refill",after:{...before,energy:150}};
const ri={...intent,remaining:[refill],itemId:null};
assert.equal(prep(ri).context.decision.resources.points,30);assert.deepEqual(prep(ri).context.decision.resources.rawBalance,{observed:60,reserved:30});
c.sources.money.data.points=59;assert.throws(()=>prep(ri),/points/);reset();
c.sources.money.cached=true;assert.throws(()=>prep(ri),/source/);reset();
const xanax={...candy,type:"xanax",after:{...before,energy:370,happy:4275,drug:25200}};
const xi={...intent,remaining:[xanax]};
c.sources.inventory.data={category:"Drug",rows:[{item_id:1234,name:"Xanax",quantity:5}]};
c.sources.itemCatalog.data.rows=[{id:1234,name:"Xanax",type:"Drug"}];
assert.equal(prep(xi).context.decision.resources.reserveXanax,2);
assert.equal(prep(xi).context.decision.resources.item.owned,5);assert.deepEqual(prep(xi).context.decision.resources.rawBalance,{observed:5,reserved:2});
c.sources.education.data.drugAllowed=false;assert.throws(()=>prep(xi),/Drug policy/);c.sources.education.data.drugAllowed=true;
const beforeDrug=copy(c),setPolicy=(key,value)=>{c.record.bundle.records.find(r=>r.section===key).value=JSON.stringify(value);};
for(const patch of [{drugAllowed:false,penalty:null},{drugAllowed:false,penalty:5},{drugAllowed:true,penalty:4}]){
 c=copy(beforeDrug);c.sources.icons.data=patch;if(patch.penalty===4)setPolicy("calendar-settings",{restrict:4});
 assert.throws(()=>prep(xi),/Drug policy/);
}
c=copy(beforeDrug);setPolicy("focus",{odRisk:"low"});assert.throws(()=>prep(xi),/Drug policy/);
c=copy(beforeDrug);setPolicy("focus",{});assert.throws(()=>prep(xi),/Drug policy/);
c=copy(beforeDrug);setPolicy("calendar-settings",{});assert.throws(()=>prep(xi),/Drug policy/);
c=copy(beforeDrug);c.reservations.items[0].quantity=5;assert.throws(()=>prep(xi),/unreserved/);reset();
console.log("PASS dormant training evidence adapter source freshness, identity, reservations and epoch/context guard.");
