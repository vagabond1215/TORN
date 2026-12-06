"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const A=require("../attack-model.js"),R=require("../racing-model.js"),J=require("../job-company-model.js");
const source=fs.readFileSync(path.join(__dirname,"..","guide-features.js"),"utf8");
const slice=source.slice(source.indexOf("  let companySession=null"),source.indexOf("  // Money history is observation-only"));
function harness(){
 let t=1800000000000,route="attacking",epoch=1,secret="test",requests=0,readFail=true,writeFail=false,readCalls=0,writeCalls=0;
 const owner=12,company=44,state={identity:{id:owner},data:{job:{job:{type:"company",id:company}}},errors:{},cachedSources:{},fetchedAt:{job:t}};
 const attackRow={id:101,started:1799999900,ended:1799999910,attacker:{id:23,name:"Enemy",faction:{id:44}},defender:{id:owner,name:"Self"},result:"Hospitalized",respect_gain:1,respect_loss:2,is_ranked_war:true};
 let attacks=A.apply(A.empty(owner),owner,"incoming",A.decode({attacks:[attackRow]},owner,"incoming",t));
 attacks=A.apply(attacks,owner,"outgoing",A.decode({attacks:[]},owner,"outgoing",t));
 let racing=R.apply(R.empty(owner),owner,"races",{rows:[],at:t,more:false});
 const profile={id:company,director:{id:owner}},roster={access:"director",rows:[{id:owner,name:"Self",wage:100,stats:{manual_labor:1}}]};
 let companyRecord=J.combineSnapshots(J.snapshot(null,"profile",profile,t),J.snapshot(null,"roster",roster,t));
 const cache={
  getPersonalAttacks:async()=>{readCalls++;if(readFail)throw Error("read");return attacks;},
  putPersonalAttacks:async(_,r)=>{writeCalls++;if(writeFail)throw Error("write");return attacks=A.combine(attacks,r,owner);},
  getRacing:async()=>{readCalls++;if(readFail)throw Error("read");return racing;},
  putRacing:async(_,r)=>{writeCalls++;if(writeFail)throw Error("write");return racing=R.combine(racing,r,owner);},
  getCompany:async()=>{readCalls++;if(readFail)throw Error("read");return companyRecord;},
  mergeCompany:async(_,__,r)=>{writeCalls++;if(writeFail)throw Error("write");return companyRecord=J.combineSnapshots(companyRecord,r);}
 };
 const factory=new Function("state","now","routeName","request","tornFactionDataCache","tornAttackModel","tornRacingModel","tornJobCompany","tornJobsGuide","tornAttackingGuide","tornRacingGuide","announce","getEpoch","getSecret","document",
  "let epoch=getEpoch(),secret=getSecret();const mins=60000,hrs=3600000,days=86400000;"+slice+"\nreturn {archiveDue,recoverArchive,attackDue,attackView,updatePersonalAttacks,racingDue,racingView,updateRacing,companyDue,companyView,updateCompany,setEpoch:x=>epoch=x};");
 const g=factory(state,()=>t,()=>route,async()=>{requests++;throw Error("API unavailable");},cache,A,R,J,{currentTab:()=>"overview"},{currentTab:()=>"overview"},{currentTab:()=>"overview"},()=>{},()=>epoch,()=>secret,{visibilityState:"visible"});
 return {g,state,advance:n=>t+=n,route:r=>route=r,failRead:x=>readFail=x,failWrite:x=>writeFail=x,counts:()=>({requests,readCalls,writeCalls}),time:()=>t};
}
async function run(){
 const h=harness(),g=h.g;
 const first=await g.updatePersonalAttacks(1,"test",false,false);
 assert.equal(first.requested,2);assert.equal(first.failures,2);assert.equal(g.attackView().storageError,true);
 assert.equal(g.attackDue(),false);h.advance(60000);h.failRead(false);
 assert.equal(g.attackDue(),true);const restored=await g.updatePersonalAttacks(1,"test",false,false);
 assert.equal(restored.requested,0);assert.equal(g.attackView().record.rows.length,1);assert.equal(g.attackView().storageError,false);assert.equal(h.counts().writeCalls,0);
 h.route("racing");h.failRead(true);const r1=await g.updateRacing(1,"test",false,false);assert.equal(r1.requested,1);assert.equal(g.racingView().storageError,true);
 h.advance(60000);h.failRead(false);assert.equal(g.racingDue(),true);const r2=await g.updateRacing(1,"test",false,false);assert.equal(r2.requested,0);assert.equal(g.racingView().storageError,false);
 h.route("jobs");h.failRead(true);h.state.cachedSources.job=true;assert.equal(await g.updateCompany(1,"test",false),0);assert.equal(g.companyView().storageError,true);
 h.advance(60000);h.failRead(false);assert.equal(g.companyDue(),true);assert.equal(await g.updateCompany(1,"test",false),0);assert.equal(g.companyView().storageError,false);assert.equal(g.companyView().verified,false);assert.equal(g.companyView().roster.value.rows[0].wage,null);assert.equal(h.counts().requests,3);
 let clock=1800000000000,active=true,fail=true,stored=[1],reads=0,writes=0;
 const local={record:[2],hydrated:false};
 // Extract the exact recovery helper with a controllable clock.
 const helper=source.slice(source.indexOf("  function archiveDue("),source.indexOf("  // A bounded two-direction head read"));
 const {archiveDue,recoverArchive}=new Function("now",helper+"\nreturn {archiveDue,recoverArchive};")(()=>clock);
 const read=async()=>{reads++;if(fail)throw Error("read");return stored;},write=async r=>{writes++;if(fail)throw Error("write");return stored=[...new Set([...stored,...r])];},combine=(a,b)=>[...new Set([...a,...b])],recover=()=>recoverArchive(local,()=>active,read,write,combine);
 assert.equal(await recover(),false);assert.equal(writes,0);assert.equal(archiveDue(local),false);clock+=60000;fail=false;assert.equal(await recover(),true);assert.deepEqual(local.record,[2,1]);local.dirty=true;local.record.push(3);fail=true;assert.equal(await recover(),false);assert.equal(local.dirty,true);clock+=60000;fail=false;assert.equal(archiveDue(local),true);assert.equal(await recover(),true);assert.equal(stored.includes(3),true);assert.equal(local.dirty,false);
 local.dirty=true;assert.equal(await recoverArchive(local,()=>active,read,async()=>{active=false;return [99]},combine),false);assert.equal(local.record.includes(99),false);assert.equal(local.dirty,true);clock+=60000;assert.equal(archiveDue(local),true);
 const full=J.snapshot(null,"roster",{access:"director",rows:[{id:12,wage:100}]},100),pub=J.snapshot(null,"roster",{access:"public",rows:[{id:12,wage:null}]},200),profile=J.snapshot(null,"profile",{id:44},150);
 const merged=J.combineSnapshots(J.combineSnapshots(full,profile),pub);assert.equal(merged.profile.value.id,44);assert.equal(merged.roster.value.access,"public");assert.equal(merged.roster.value.rows[0].wage,null);assert.equal(J.combineSnapshots(merged,full).roster.at,200);
 console.log("Archive recovery and access-scope regression checks passed.");
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
