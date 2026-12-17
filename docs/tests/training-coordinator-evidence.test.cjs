"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const s=fs.readFileSync(path.join(__dirname,"..","guide-features.js"),"utf8");
const cut=(a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start);assert.ok(start>=0&&end>start);return s.slice(start,end);};
const racing=fs.readFileSync(path.join(__dirname,"..","racing-model.js"),"utf8");
const make=new Function(racing+`\nlet clock=1800000000000,epoch=1,secret="synthetic",idleVerifiedEpoch=1;const now=()=>clock;
const state={identity:{id:123},sourceMeta:{},fetchedAt:{},failedAt:{},cachedSources:{},data:{},inventory:{},errors:{},inventoryErrors:{},bridge:null};`+
cut("  const sourceKinds=","  // Merge independent selections")+
cut("  function idleLogSession()","  async function idleLogPage(")+`
return {state,lease:trainingEvidenceLease,now,advance:n=>clock+=n,
 rotate(){epoch++;idleVerifiedEpoch=epoch;trainingReceipts.clear();},
 unverify(){idleVerifiedEpoch=-1;},verify(){idleVerifiedEpoch=epoch;},
 success(name,value,mode="single"){const inv=name.startsWith("inventory:");state.fetchedAt[name]=now();noteSourceSuccess(name,now(),value);
 if(inv){state.inventory[name.slice(10)]=value.list;delete state.inventoryErrors[name.slice(10)];}
 else{state.data[name]=value;delete state.errors[name];}
 delete state.cachedSources[name];delete state.failedAt[name];noteTrainingReceipt(name,mode);},
 fail(name){noteSourceFailure(name,now(),{tornCode:16});state.failedAt[name]=now();},
 bridge(){trainingReceipts.delete("bars");state.bridge={timestamp:now()};}
};`);
const h=make(),st=h.state,first=h.now(),lease=h.lease();
assert.equal(lease.playerId,"123");assert.equal(lease.isCurrent(),true);
assert.throws(()=>lease.read("bars"),/receipt/);
const bars={bars:{energy:{current:120,maximum:150},happy:{current:4200,maximum:5000}}};
h.success("bars",bars);
assert.deepEqual(lease.read("bars"),{playerId:"123",at:first,origin:"API",cached:false,error:false,failure:false,coverage:"complete",data:{energy:120,cap:150,happy:4200,maxHappy:5000}});
const extracted=lease.read("bars");extracted.data.energy=9;assert.equal(lease.read("bars").data.energy,120);
st.data.bars.bars.energy.current=121;assert.throws(()=>lease.read("bars"),/receipt/);st.data.bars.bars.energy.current=120;
st.cachedSources.bars=true;assert.throws(()=>lease.read("bars"),/receipt/);delete st.cachedSources.bars;
st.bridge={timestamp:first};assert.throws(()=>lease.read("bars"),/receipt/);st.bridge=null;
h.bridge();st.bridge=null;assert.throws(()=>lease.read("bars"),/receipt/);
h.success("bars",bars);h.fail("bars");delete st.failedAt.bars;delete st.sourceMeta.bars.failure;assert.throws(()=>lease.read("bars"),/receipt/);
h.success("bars",bars);h.advance(120001);assert.throws(()=>lease.read("bars"),/receipt/);
h.success("bars",bars);h.success("cooldowns",{cooldowns:{drug:0,booster:{remaining:300}}});
assert.deepEqual(lease.read("cooldowns").data,{drug:0,booster:300});
h.success("cooldowns",{cooldowns:{drug:"0",booster:0}});assert.throws(()=>lease.read("cooldowns"),/Incomplete/);
h.success("battlestats",{battlestats:{strength:{value:1005},defense:20,speed:30,dexterity:40}});
assert.deepEqual(lease.read("battleStats","strength").data,{statKey:"strength",stat:1005});
assert.throws(()=>lease.read("battleStats","unknown"),/stat/);
assert.throws(()=>lease.read("battlestats"),/not mapped/);
h.success("refills",{refills:{energy_refill_used:false}});assert.deepEqual(lease.read("refill").data,{used:false});
h.success("refills",{refills:{energy_refill_used:false,energy:{used:true}}});assert.throws(()=>lease.read("refill"),/conflicting/);
h.success("refills",{refills:{energy:{used:false}}});assert.equal(lease.read("refill").data.used,false);
h.success("money",{money:{wallet:50}});assert.throws(()=>lease.read("money"),/points/);
h.success("money",{money:{points:0}});assert.equal(lease.read("money").data.points,0);
h.success("profile",{profile:{status:{state:"Okay"}}});assert.equal(lease.read("profile").data.status,"okay");
h.success("inventory:Candy",{list:[{id:123,quantity:2}],truncated:false,total:1,pages:1});
assert.deepEqual(lease.read("inventory","Candy").data,{category:"Candy",rows:[{id:123,quantity:2}]});
assert.throws(()=>lease.read("inventory","Drug"),/receipt/);
h.success("inventory:Candy",{list:[{id:123}],truncated:true,total:2,pages:1});assert.throws(()=>lease.read("inventory","Candy"),/receipt/);
h.success("inventory:Candy",{list:[],truncated:false,total:0,pages:1});assert.deepEqual(lease.read("inventory","Candy").data.rows,[]);
h.success("inventory:Candy",{list:[],truncated:false,total:2,pages:1});assert.throws(()=>lease.read("inventory","Candy"),/Incomplete/);
for(const k of ["education","icons","perks"])assert.throws(()=>lease.read(k),/not mapped/);
h.success("itemCatalog",{items:[{id:123,name:"Lollipop",type:"Candy"}]});
assert.deepEqual(lease.read("itemCatalog").data,{rows:[{id:123,name:"Lollipop",type:"Candy"}]});
h.success("itemCatalog",{items:{"123":{name:"Lollipop",type:"Candy"}}});
assert.equal(lease.read("itemCatalog").data.rows[0].id,123);
for(const p of [{items:{"123":{id:124,name:"Lollipop",type:"Candy"}}},{items:[{id:123,name:"Lollipop",type:"Candy"},{id:123,name:"Other",type:"Drug"}]},
 {items:[{id:123,name:"Lollipop",type:"Candy"}],_metadata:{links:{next:"page"}}},{items:[{id:123,name:"Lollipop",type:"Candy",category:"Drug"}]}]){
 h.success("itemCatalog",p);assert.throws(()=>lease.read("itemCatalog"),/catalog/i);
}
h.success("gymCatalog",{gyms:[{id:5,name:"Gym",energy_cost:10}]});
const catalogAt=h.now();h.advance(1000);h.success("gym",{gym:{active_gym:{id:5,name:"Gym"}}});
assert.deepEqual(lease.read("gym").data,{name:"Gym",energy:10});assert.equal(lease.read("gym").at,catalogAt);
h.success("gym",{gym:{active_gym:{id:5,name:"Different"}}});assert.throws(()=>lease.read("gym"),/match/);
h.success("gym",{gym:{active_gym:5}});h.success("gymCatalog",{gyms:[{id:5,name:"Gym"}]});assert.throws(()=>lease.read("gym"),/Energy cost/);
h.success("gymCatalog",{gyms:[{id:5,name:"Gym",energy:10,energy_cost:5}]});assert.throws(()=>lease.read("gym"),/Energy cost/);
h.success("travel",{travel:{destination:"Torn",time_left:0}});assert.deepEqual(lease.read("travel").data,{home:true});
h.success("travel",{travel:{destination:"Switzerland",time_left:0}});assert.equal(lease.read("travel").data.home,false);
h.success("travel",{travel:{destination:"Torn",time_left:10}});assert.equal(lease.read("travel").data.home,false);
h.success("travel",{travel:{destination:"Torn",time_left:0,remaining:10}});assert.throws(()=>lease.read("travel"),/travel/);
h.success("travel",{travel:{destination:"Torn"}});assert.throws(()=>lease.read("travel"),/travel/);
h.success("races",{races:[]},"multi");assert.throws(()=>lease.read("races"),/individual/);
h.success("races",{races:[],_metadata:{links:{next:null}}});assert.equal(lease.read("races").data.idle,true);
h.success("races",{races:[{id:2,status:"open"}]});assert.equal(lease.read("races").data.idle,false);
h.success("races",{races:[],_metadata:{links:{next:"page"}}});assert.throws(()=>lease.read("races"),/unresolved/);
h.success("races",{races:[{id:2,status:"unknown"}]});assert.throws(()=>lease.read("races"),/unresolved/);
h.success("factionWars",{wars:{ranked:null}});assert.deepEqual(lease.read("factionWars").data,{ranked:null});
const warStart=Math.floor(h.now()/1000)+3600;
h.success("factionWars",{wars:{ranked:{start:warStart,end:0,winner:0}}});
assert.deepEqual(lease.read("factionWars").data,{ranked:{start:warStart*1000,end:null}});
for(const wars of [{},{ranked:{}},{ranked:{start:warStart,end:warStart-1}},{ranked:{start:warStart,end:0,winner:5}}]){
 h.success("factionWars",{wars});assert.throws(()=>lease.read("factionWars"),/Unresolved/);
}
assert.throws(()=>lease.read("bars","extra"),/scope/);
h.rotate();assert.equal(lease.isCurrent(),false);assert.throws(()=>lease.read("bars"),/epoch/);
const next=h.lease();assert.throws(()=>next.read("bars"),/receipt/);
h.unverify();assert.equal(h.lease(),null);h.success("bars",bars);h.verify();assert.throws(()=>h.lease().read("bars"),/receipt/);
h.success("bars",bars);assert.equal(h.lease().read("bars").data.energy,120);
assert.ok(s.includes('trainingReceipts.delete("bars");\n    state.data.bars={bars:clean};'));
assert.ok(s.includes('delete state.errors[name];noteTrainingReceipt(name,"multi");succeeded++;'));
assert.ok(s.includes("noteTrainingReceipt(job.name);"));
assert.ok(s.includes("rateLimitUntil,sourceInfo,trainingEvidenceLease,acceptLocalSnapshot,"));
console.log("PASS coordinator receipt lease, source identity, exact field mapping and unsupported policy holds.");
