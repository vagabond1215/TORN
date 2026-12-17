"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const s=fs.readFileSync(path.join(__dirname,"..","guide-features.js"),"utf8");
const cut=(a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start);assert.ok(start>=0&&end>start);return s.slice(start,end);};
const make=new Function(`let clock=1800000000000,epoch=1,secret="synthetic",idleVerifiedEpoch=1;const now=()=>clock;
const state={identity:{id:123},sourceMeta:{},fetchedAt:{},failedAt:{},cachedSources:{},data:{},inventory:{},errors:{},inventoryErrors:{},bridge:null};`+
cut("  const sourceKinds=","  // Merge independent selections")+
cut("  function idleLogSession()","  async function idleLogPage(")+`
return {state,lease:trainingEvidenceLease,now,advance:n=>clock+=n,
 rotate(){epoch++;idleVerifiedEpoch=epoch;trainingReceipts.clear();},
 unverify(){idleVerifiedEpoch=-1;},verify(){idleVerifiedEpoch=epoch;},
 success(name,value){const inv=name.startsWith("inventory:");state.fetchedAt[name]=now();noteSourceSuccess(name,now(),value);
 if(inv){state.inventory[name.slice(10)]=value.list;delete state.inventoryErrors[name.slice(10)];}
 else{state.data[name]=value;delete state.errors[name];}
 delete state.cachedSources[name];delete state.failedAt[name];noteTrainingReceipt(name);},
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
for(const k of ["travel","races","factionWars","gym","education","icons","perks","itemCatalog"])assert.throws(()=>lease.read(k),/not mapped/);
assert.throws(()=>lease.read("bars","extra"),/scope/);
h.rotate();assert.equal(lease.isCurrent(),false);assert.throws(()=>lease.read("bars"),/epoch/);
const next=h.lease();assert.throws(()=>next.read("bars"),/receipt/);
h.unverify();assert.equal(h.lease(),null);h.success("bars",bars);h.verify();assert.throws(()=>h.lease().read("bars"),/receipt/);
h.success("bars",bars);assert.equal(h.lease().read("bars").data.energy,120);
assert.ok(s.includes('trainingReceipts.delete("bars");\n    state.data.bars={bars:clean};'));
assert.ok(s.includes("delete state.errors[name];noteTrainingReceipt(name);succeeded++;"));
assert.ok(s.includes("noteTrainingReceipt(job.name);"));
assert.ok(s.includes("rateLimitUntil,sourceInfo,trainingEvidenceLease,acceptLocalSnapshot,"));
console.log("PASS coordinator receipt lease, source identity, exact field mapping and unsupported policy holds.");
