"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n+".js"),"utf8");
const {r,l,g,p}=new Function(["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store","account-training-lifecycle","training-activity-coverage","training-reservation-producer","training-evidence-adapter","inventory-planner","training-guarded-review"].map(read).join("\n")+"\nreturn {r:tornAccountRevisions,l:tornCalendarLineage,g:tornAccountTransactionStore,p:tornTrainingGuardedReview};")();
const id="123",now=Date.now(),started=now-60000,stamp=now-1000,copy=x=>JSON.parse(JSON.stringify(x));
const before={energy:120,happy:4200,drug:0,booster:0,stat:1005};
const candy={type:"candy",at:0,end:0,quantity:1,energy:null,before,after:{...before,happy:4225,booster:1800},reason:null};
const session={version:1,label:"Happy jump",source:"optimal-budget",stat:"Strength",statKey:"strength",budget:900,excludeOwned:true,confirmedSpend:0,
 periods:[1,7,28].map(days=>({days,gain:null,value:null,energy:null,costs:null})),drugRisk:false,started,index:0,actions:[candy],cycleSpend:900,
 notBefore:started,completed:{},manualConfirmations:{},timing:{xanaxCD:25200,ecstasyCD:12900,boosterCap:86400,candyCD:1800,dvdCD:21600},gym:{name:"Gym",energy:10},maxEnergy:150};
const intent={started,index:0,reason:"Review owned candy",attestedNoAdditionalActions:true,remaining:[candy],cycleSpend:900,itemId:1234};
const src=data=>({playerId:id,at:stamp,origin:"API",cached:false,error:false,failure:false,coverage:"complete",data});
const originalSources={bars:src({energy:120,cap:150,happy:4200,maxHappy:5000}),cooldowns:src({drug:0,booster:0}),battleStats:src({statKey:"strength",stat:1005}),refill:src({used:false}),
 profile:src({status:"okay"}),travel:src({home:true}),races:src({idle:true}),factionWars:src({ranked:null}),gym:src({name:"Gym",energy:10}),education:src({drugAllowed:true}),icons:src({drugAllowed:true,penalty:2}),
 inventory:src({category:"Candy",rows:[{item_id:1234,name:"Lollipop",quantity:5}]}),itemCatalog:src({rows:[{id:1234,name:"Lollipop",type:"Candy"}]}),
 perks:src({drugAllowed:true,boosterCap:86400,candySeconds:1800,dvdSeconds:21600,effects:[{id:1234,happyGain:25}]}),war:src({factionId:42,ranked:null}),oc:src({assignment:null,claims:[]})};
const eventRaw=JSON.stringify({eventPlans:{halloween:{targets:{candy:100}}}});
async function fixture(options,{manual=true,targets=true}={}){
 const records=[{section:"calendar-events",value:"[]"},{section:"activity-spend",value:"[]"},{section:"training-session-review",value:JSON.stringify(session)},
 {section:"focus",value:'{"odRisk":"medium"}'},{section:"calendar-settings",value:'{"restrict":5}'},...(targets?[{section:"inventory-reserve-targets",value:'{"version":1,"targets":[{"id":1234,"purpose":"Events","target":2}]}'}]:[])].sort((a,b)=>a.section.localeCompare(b.section));
 const omitted=[],markers=[];let manifest=await r.observe(r.empty(id),{records,omitted,deleted:markers},id,options);
 if(manual){const basis=await g.activityReviewBasis({manifestRaw:JSON.stringify(manifest)},eventRaw,options);
 records.push({section:"activity-commitment-review",value:JSON.stringify({version:1,reviewedAt:stamp,expiresAt:now+3600000,basis,domains:{crime:{attested:true,claims:[]},events:{attested:true,claims:[{id:"e1",itemId:1234,quantity:1}]},general:{attested:true,claims:[]}}})});
 records.sort((a,b)=>a.section.localeCompare(b.section));manifest=await r.observe(manifest,{records,omitted,deleted:markers},id,options);}
 const lineage=await l.initialize({records,omitted,manifest},id,options);
 return {playerId:id,record:{version:1,playerId:id,generation:2,bundle:{records,omitted,markers,manifestRaw:JSON.stringify(manifest),lineageRaw:JSON.stringify(lineage)},trainingState:{kind:"active",stageRaw:null}},journalPending:false,eventWorkspaceRaw:eventRaw};
}
function db(initial){
 let current=copy(initial),afterPut=null,afterCommit=null,quota=false;
 const micro=fn=>Promise.resolve().then(fn);
 const engine={close(){},transaction(){
  let staged=copy(current),aborted=false,wrote=false;
  const finish=()=>micro(()=>{if(!aborted){current=staged;if(wrote&&afterCommit)afterCommit();tx.oncomplete?.();}});
  const request=(result,write=false)=>{const q={result};micro(()=>{if(aborted)return;if(write&&quota){tx.error=Error("QuotaExceededError");tx.abort();return;}if(write&&afterPut)afterPut();q.onsuccess?.();if(!aborted&&(write||!wrote))finish();});return q;};
  const tx={objectStore:()=>({get:()=>request(staged),put:v=>{wrote=true;staged=copy(v);return request(undefined,true);}}),abort(){if(aborted)return;aborted=true;micro(()=>tx.onabort?.());}};
  return tx;
 }};
 return {indexedDB:{open(){const q={result:engine};micro(()=>q.onsuccess?.());return q;}},get current(){return copy(current)},afterPut:fn=>afterPut=fn,afterCommit:fn=>afterCommit=fn,quota:v=>quota=v};
}

async function run(options={}){
 let clock=now,current=true,sources=copy(originalSources),c=await fixture(options),initial=copy(c);
 const realNow=Date.now;Date.now=()=>clock;
 try{
 const read=(k,q=null)=>{if(!sources[k])throw Error("Missing receipt: "+k);
  if(k==="battleStats")assert.equal(q,"strength");if(k==="inventory")assert.equal(q,"Candy");if(k==="perks")assert.equal(q,1234);
  return copy(sources[k]);};
 const lease={playerId:id,isCurrent:()=>current,read,readActivity:read};
 const fake=db(initial.record),conn=await g.open({indexedDB:fake.indexedDB});
 const host=conn.guardedTrainingReviews({readContext:()=>c,lease,now:()=>clock},options);
 const preview=(i=intent)=>host.preview(id,c,i),reset=()=>{c=copy(initial);clock=now;current=true;sources=copy(originalSources);};
 assert.throws(()=>p.forProduction(),/not installed/);assert.throws(()=>p.create({}),/host/);
 const v=await preview();assert.equal(v.generation,2);assert.equal(v.index,0);assert.equal(v.decision.resources.item.owned,3);
 assert.deepEqual(v.decision.resources.rawBalance,{observed:5,reserved:2});
 assert.equal(v.activityReport.domains.events.reason,"Explicit manual review (not API observation)");
 assert.equal(Object.isFrozen(v.decision.resources),true);assert.deepEqual(c,initial);
 await assert.rejects(()=>host.commit(copy(v),true),/approval/);await assert.rejects(()=>host.commit(v,false),/approval/);
 const foreign=conn.guardedTrainingReviews({readContext:()=>c,lease,now:()=>clock},options);
 await assert.rejects(()=>foreign.commit(v,true),/approval/);
 // A source change must abort even when the resource would remain eligible.
 sources.inventory.data.rows[0].quantity=6;await assert.rejects(()=>host.commit(v,true),/changed/);
 await assert.rejects(()=>host.commit(v,true),/approval/);assert.deepEqual(fake.current,initial.record);
 for(const mutate of [
 ()=>sources.bars.data.energy++,()=>sources.cooldowns.data.booster++,()=>sources.refill.data.used=true,
 ()=>sources.war.data.factionId++,()=>sources.oc.data.assignment=5,()=>sources.itemCatalog.data.rows[0].name="Other",
 ()=>sources.perks.data.candySeconds++,()=>c.eventWorkspaceRaw+=" ",()=>c.record.generation++,()=>c.journalPending=true,
 ()=>{current=false;},()=>{clock=now+5001;}
 ]){reset();const token=await preview();mutate();await assert.rejects(()=>host.commit(token,true));assert.deepEqual(fake.current,initial.record);}
 reset();sources.factionWars.data.ranked={start:now+100000,end:null};await assert.rejects(preview,/conflicts/);
 reset();c=await fixture(options,{manual:false});await assert.rejects(preview,/authority/);
 reset();delete c.eventWorkspaceRaw;await assert.rejects(preview,/hold/);
 reset();sources.inventory.data.rows[0].quantity=2;await assert.rejects(preview,/unreserved/);
 reset();sources.war.at=stamp-500;const scoped=await preview();assert.equal(scoped.decision.policy.sources.factionWars,stamp-500);
 reset();const token=await preview();fake.quota(true);await assert.rejects(()=>host.commit(token,true),/Quota/);assert.deepEqual(fake.current,initial.record);fake.quota(false);
 reset();const mid=await preview();fake.afterPut(()=>sources.inventory.data.rows[0].quantity++);await assert.rejects(()=>host.commit(mid,true),/changed/);assert.deepEqual(fake.current,initial.record);fake.afterPut(null);
 reset();const good=await preview(),competing=await preview();const result=await host.commit(good,true);
 assert.deepEqual(result,{status:"committed",generation:3,started,index:0,current:true});
 assert.equal(fake.current.generation,3);const retained=JSON.parse(fake.current.bundle.records.find(x=>x.section==="training-session-review").value);
 assert.equal(retained.index,0);assert.equal(retained.confirmedSpend,0);assert.deepEqual(retained.planChanges.at(-1).scheduler.resources.rawBalance,{observed:5,reserved:2});
 assert.deepEqual(retained.completed,{});assert.deepEqual(retained.actions,intent.remaining);
 for(const row of initial.record.bundle.records.filter(x=>x.section!=="training-session-review"))assert.deepEqual(fake.current.bundle.records.find(x=>x.section===row.section),row);
 await g.verifyTrainingRecord(fake.current,id,options);
 assert.deepEqual(await host.commit(competing,true),{status:"stale",generation:3,current:true});
 await assert.rejects(()=>host.commit(good,true),/approval/);conn.close();
 reset();const other=db(initial.record),con=await g.open({indexedDB:other.indexedDB});
 const h=con.guardedTrainingReviews({readContext:()=>c,lease,now:()=>clock},options);
 const post=await h.preview(id,c,intent);other.afterCommit(()=>{current=false;});
 assert.deepEqual(await h.commit(post,true),{status:"committed",generation:3,started,index:0,current:false});con.close();
 console.log("PASS composed guarded training review, scoped sources, single-use approval, exact CAS and rollback.");
 }finally{Date.now=realNow;}
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
