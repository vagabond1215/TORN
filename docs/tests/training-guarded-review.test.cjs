"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n+".js"),"utf8");
const {r,l,g,p,recovery}=new Function(["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store","account-training-lifecycle","training-activity-coverage","training-reservation-producer","training-evidence-adapter","inventory-planner","training-guarded-review"].map(read).join("\n")+"\nreturn {r:tornAccountRevisions,l:tornCalendarLineage,g:tornAccountTransactionStore,p:tornTrainingGuardedReview,recovery:tornTrainingRecovery};")();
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
async function fixture(options,{manual=true,targets=true,events=[],retainedDeadline=null}={}){
 const records=[{section:"calendar-events",value:JSON.stringify(events)},{section:"activity-spend",value:"[]"},{section:"training-session-review",value:JSON.stringify({...session,...(retainedDeadline===null?{}:{deadline:retainedDeadline})})},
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
 // Changed capacity and external refill: retain immutable historical
 // assumptions, never fabricate an executed action or credit a refill.
 reset();const changedDB=db(initial.record),changedConn=await g.open({indexedDB:changedDB.indexedDB});
 const changedHost=changedConn.guardedTrainingReviews({readContext:()=>c,lease,now:()=>clock},options);
 const gym={type:"train",at:0,end:0,quantity:1,energy:10,before,after:{...before,energy:110,stat:1010},reason:null};
 const gi={...intent,itemId:null,remaining:[gym]},ri={...gi,reconcile:true};
 const cp=(i=ri)=>changedHost.preview(id,c,i);
 await assert.rejects(cp,/changed gym-only/);
 sources.bars.data.cap=100;
 await assert.rejects(()=>cp(gi),/fresh account state/);
 const lower=await cp();assert.deepEqual(lower.decision.reconciliation,{kind:"gym-state",retainedCap:150,observedCap:100,refillUsedOutsideSession:false});
 sources.bars.data.cap=200;await assert.rejects(()=>changedHost.commit(lower,true),/changed/);
 sources.refill.data.used=true;
 await assert.rejects(()=>cp({...intent,reconcile:true}),/gym-only/);
 const reviewed=await cp();assert.equal(reviewed.decision.reconciliation.observedCap,200);
 assert.equal(reviewed.decision.reconciliation.refillUsedOutsideSession,true);
 assert.deepEqual(await changedHost.commit(reviewed,true),{status:"committed",generation:3,started,index:0,current:true});
 const out=JSON.parse(changedDB.current.bundle.records.find(x=>x.section==="training-session-review").value);
 assert.equal(out.maxEnergy,150);assert.equal(out.index,0);assert.equal(out.confirmedSpend,0);
 assert.equal(Object.hasOwn(out,"refillDay"),false);assert.deepEqual(out.completed,{});
 assert.deepEqual(out.planChanges.at(-1).scheduler.reconciliation,reviewed.decision.reconciliation);
 assert.equal(recovery.validSession(out,clock,id),true);
 assert.equal(recovery.observedRefillConflict(out,clock+1),true);
 assert.equal(recovery.observedRefillConflict(out,(Math.floor(clock/86400000)+1)*86400000),false);
 assert.equal(recovery.archivedRefillConflict({retirement:{sessionRaw:JSON.stringify(out)}},clock+1),true);
 const tampered=copy(out);tampered.planChanges.at(-1).scheduler.reconciliation.observedCap=201;
 assert.equal(recovery.validSession(tampered,clock,id),false);
 c={...c,record:changedDB.current};clock=now+2000;
 for(const v of Object.values(sources))v.at=now+1000;
 sources.refill.data.used=false;sources.bars.data.cap=150;
 await assert.rejects(()=>cp(gi),/contradicts retained same-day/);
 sources.refill.data.used=true;const repeat=await cp();
 assert.equal(repeat.decision.reconciliation.refillUsedOutsideSession,true);
 changedConn.close();
 // A new nearer deadline can shorten, but disappearance of an old
 // commitment is not authorization to extend the retained deadline.
 reset();const oldDeadline=now+3600000,newDeadline=now+120000;
 c=await fixture(options,{retainedDeadline:oldDeadline,events:[{id:"future-trip",kind:"travel",title:"Trip",start:newDeadline,end:newDeadline+3600000,source:"manual",blocking:true}]});
 const deadlineDB=db(c.record),deadlineConn=await g.open({indexedDB:deadlineDB.indexedDB});
 const dh=deadlineConn.guardedTrainingReviews({readContext:()=>c,lease,now:()=>clock},options);
 const d=await dh.preview(id,c,gi);await dh.commit(d,true);
 assert.equal(JSON.parse(deadlineDB.current.bundle.records.find(x=>x.section==="training-session-review").value).deadline,newDeadline);
 deadlineConn.close();
 reset();c=await fixture(options,{retainedDeadline:oldDeadline});const heldDB=db(c.record),heldConn=await g.open({indexedDB:heldDB.indexedDB});
 const hh=heldConn.guardedTrainingReviews({readContext:()=>c,lease,now:()=>clock},options);
 await hh.commit(await hh.preview(id,c,gi),true);
 assert.equal(JSON.parse(heldDB.current.bundle.records.find(x=>x.section==="training-session-review").value).deadline,oldDeadline);
 heldConn.close();
 reset();sources.perks.data.boosterCap=172800;const blockedDB=db(c.record),blockedConn=await g.open({indexedDB:blockedDB.indexedDB});
 const bh=blockedConn.guardedTrainingReviews({readContext:()=>c,lease,now:()=>clock},options);
 await assert.rejects(()=>bh.preview(id,c,intent),/capacity conflict/);
 sources.gym.data.energy=5;await assert.rejects(()=>bh.preview(id,c,gi),/gym/);blockedConn.close();
 // Booster reconciliation must preserve prior reviews and confirmed
 // history; new effects apply only to the explicitly reviewed head.
 reset();const boostDB=db(initial.record),bc=await g.open({indexedDB:boostDB.indexedDB});
 const boostHost=bc.guardedTrainingReviews({readContext:()=>c,lease,now:()=>clock},options);
 const readSession=record=>JSON.parse(record.bundle.records.find(x=>x.section==="training-session-review").value);
 const boosted={...candy,after:{...candy.after,booster:810}};
 const boosterIntent={...intent,reconcile:"booster",remaining:[boosted]};
 const bp=(i=boosterIntent)=>boostHost.preview(id,c,i);
 await assert.rejects(()=>bp({...intent,reconcile:"booster"}),/changed booster/);
 // Persist an original timing review, then re-review with fresh receipts.
 await boostHost.commit(await bp(intent),true);
 const originalReview=readSession(boostDB.current).planChanges[0];
 c={...c,record:boostDB.current};clock=now+2000;for(const v of Object.values(sources))v.at=now+1000;
 sources.perks.data.boosterCap=172800;sources.perks.data.candySeconds=810;
 await assert.rejects(()=>bp(intent),/capacity conflict/);
 await assert.rejects(()=>bp({...boosterIntent,remaining:[candy]}),/projection/);
 await assert.rejects(()=>bp({...boosterIntent,advisory:[]}),/gym-only/);
 sources.perks.data.candySeconds=777;await assert.rejects(bp,/changed booster/);
 sources.perks.data.candySeconds=810;
 sources.bars.data.cap=100;await assert.rejects(bp,/compatible Energy/);sources.bars.data.cap=150;
 sources.refill.data.used=true;await assert.rejects(bp,/refill state/);sources.refill.data.used=false;
 sources.cooldowns.data.booster=171001;
 const crowded={...boosted,before:{...boosted.before,booster:171001},after:{...boosted.after,booster:171811}};
 await assert.rejects(()=>bp({...boosterIntent,remaining:[crowded]}),/capacity conflict/);
 sources.cooldowns.data.booster=0;
 const fresh=await bp();assert.deepEqual(fresh.decision.reconciliation,{kind:"booster-state",retainedCap:86400,retainedUnit:1800,observedCap:172800,observedUnit:810});
 const expiredPerk=await bp();sources.perks.data.candySeconds=900;await assert.rejects(()=>boostHost.commit(expiredPerk,true),/changed/);
 sources.perks.data.candySeconds=810;
 assert.deepEqual(await boostHost.commit(fresh,true),{status:"committed",generation:4,started,index:0,current:true});
 const changedRecord=boostDB.current,changed=readSession(changedRecord);
 assert.deepEqual(changed.timing,session.timing);assert.deepEqual(changed.planChanges[0],originalReview);
 assert.equal(changed.index,0);assert.equal(changed.confirmedSpend,0);assert.deepEqual(changed.completed,{});
 assert.equal(recovery.validSession(changed,clock,id),true);
 for(const key of ["retainedCap","retainedUnit","observedCap","observedUnit"]){
   const bad=copy(changed);bad.planChanges.at(-1).scheduler.reconciliation[key]++;
   assert.equal(recovery.validSession(bad,clock,id),false);
 }
 // The same persisted review is replayable for manual confirmation
 // and delayed evidence. No resource purchase or spend is inferred.
 clock+=1000;
 const confirmation={playerId:id,record:changedRecord,journalPending:false,decision:{kind:"confirm",started,index:0,action:boosted,at:clock,estimatedCost:null}};
 const recoveredDB=db(changedRecord),rc=await g.open({indexedDB:recoveredDB.indexedDB});
 const postAt=clock+2000,baseline=changed.planChanges.at(-1).scheduler.sample;
 const after={...baseline,sample:{...baseline.sample,at:postAt,barAt:postAt,cdAt:postAt,statAt:postAt,refillAt:postAt,happy:4225,booster:810}};
 const evidence={playerId:id,record:changedRecord,journalPending:false,decision:{kind:"recoverResource",started,index:0,action:boosted,at:postAt,reason:"Reviewed delayed booster",attestedExactAction:true,attestedNoOtherActions:true,sample:after,post:{playerId:id,source:"API",kind:"candy",at:postAt,item:{id:1234,name:"Lollipop",category:"Candy",owned:4},points:null}}};
 assert.deepEqual(await bc.confirmTrainingAction(id,confirmation,true,()=>confirmation,()=>true,options),{status:"committed",generation:5,started,index:1,current:true});
 const confirmed=readSession(boostDB.current);
 assert.deepEqual(confirmed.timing,session.timing);assert.equal(confirmed.index,1);assert.equal(confirmed.confirmedSpend,0);
 assert.equal(confirmed.boosterUntil,clock+(172800+1800)*1000);assert.equal(recovery.validSession(confirmed,clock,id),true);
 assert.deepEqual(confirmed.planChanges[0],originalReview);
 const lowBound=copy(confirmed);lowBound.boosterUntil--;assert.equal(recovery.validSession(lowBound,clock,id),false);
 clock=postAt;
 const badEvidence=copy(evidence);badEvidence.decision.sample.sample.booster=1800;
 await assert.rejects(()=>rc.recoverTrainingResource(id,badEvidence,true,()=>badEvidence,()=>true,options),/evidence/);
 assert.deepEqual(await rc.recoverTrainingResource(id,evidence,true,()=>evidence,()=>true,options),{status:"committed",generation:5,started,index:1,current:true});
 const recovered=readSession(recoveredDB.current);assert.equal(recovered.confirmedSpend,0);assert.equal(recovered.completed[0],null);assert.equal(recovered.observedConfirmations[0].historical.post.item.owned,4);
 assert.equal(recovery.validSession(recovered,clock,id),true);assert.deepEqual(recovered.timing,session.timing);
 bc.close();rc.close();
 // Capacity reduction and existing absolute floor remain fail-closed.
 const lowerTiming={...session,timing:{...session.timing,boosterCap:172800}};
 const e=copy(changed.planChanges.at(-1).scheduler);e.reconciliation={kind:"booster-state",retainedCap:172800,retainedUnit:1800,observedCap:86400,observedUnit:810};e.resources.boosterCap=86400;
 const reviewAt=changed.planChanges.at(-1).at,notBefore=changed.planChanges.at(-1).after.notBefore;
 e.savedBounds.boosterUntil=notBefore+86400*1000;
 assert.throws(()=>recovery.schedulerPlan(e,lowerTiming,reviewAt,id,clock,[boosted],notBefore,null,null),/capacity conflict/);
 e.savedBounds.boosterUntil=0;assert.equal(recovery.schedulerPlan(e,lowerTiming,reviewAt,id,clock,[boosted],notBefore,null,null),true);
 // Changed gym uses actual funded Energy, not the historical gym
 // divisor or a rewritten original session.
 reset();const gymDB=db(initial.record),gc=await g.open({indexedDB:gymDB.indexedDB});
 const gh=gc.guardedTrainingReviews({readContext:()=>c,lease,now:()=>clock},options);
 const step15={...gym,energy:15,after:{...gym.after,energy:105}};
 const step25={...gym,energy:25,after:{...gym.after,energy:95}};
 const gymIntent={...gi,reconcile:"gym",remaining:[step15]};
 const gp=(i=gymIntent)=>gh.preview(id,c,i);
 await assert.rejects(()=>gp( {...gi,reconcile:"gym"}),/changed gym identity/);
 sources.gym.data={name:"New Gym",energy:15};
 await assert.rejects(()=>gp(gi),/gym/);
 await assert.rejects(()=>gp({...intent,reconcile:"gym"}),/gym-only/);
 await assert.rejects(()=>gp({...gymIntent,advisory:[]}),/gym-only/);
 await assert.rejects(()=>gp({...gymIntent,remaining:[gym]}),/funded/);
 await assert.rejects(()=>gp({...gymIntent,remaining:[{...step15,energy:135,after:{...step15.after,energy:-15}}]}),/scheduler deadline or resource-backed plan/);
 sources.bars.data.cap=100;await assert.rejects(gp,/changed gym identity/);sources.bars.data.cap=150;
 sources.refill.data.used=true;await assert.rejects(gp,/changed gym identity/);sources.refill.data.used=false;
 sources.gym.data.energy=0;await assert.rejects(gp,/gym/);
 sources.gym.data.energy=1001;await assert.rejects(gp,/gym/);
 sources.gym.data={name:"New Gym",energy:15};
 const first=await gp(),staleGym=await gp();sources.gym.data.name="Other Gym";
 await assert.rejects(()=>gh.commit(staleGym,true),/changed/);sources.gym.data.name="New Gym";
 assert.deepEqual(first.decision.reconciliation,{kind:"gym-identity",retainedGym:{name:"Gym",energy:10},observedGym:{name:"New Gym",energy:15}});
 assert.deepEqual(first.decision.policy.gym,{name:"New Gym",energy:15});
 // Retain a gym-only tail; a later index must have a fresh review.
 const tail={...gym,at:10,end:10,energy:30,before:step15.after,after:{...step15.after,energy:75,stat:1020}};
 const withTail=await gp({...gymIntent,remaining:[step15,tail]});
 assert.deepEqual(await gh.commit(withTail,true),{status:"committed",generation:3,started,index:0,current:true});
 const plannedGym=readSession(gymDB.current),gymReview=copy(plannedGym.planChanges[0]);
 assert.deepEqual(plannedGym.gym,session.gym);assert.equal(plannedGym.index,0);assert.equal(plannedGym.confirmedSpend,0);
 assert.equal(recovery.validSession(plannedGym,clock,id),true);
 for(const mutate of [
  x=>x.planChanges[0].scheduler.reconciliation.retainedGym.energy=15,
  x=>x.planChanges[0].scheduler.reconciliation.observedGym.energy=25,
  x=>x.planChanges[0].scheduler.policy.gym.name="Forged",
  x=>delete x.planChanges[0].scheduler.policy.gym,
  x=>{x.planChanges[0].scheduler.policy.gym.energy=20;x.planChanges[0].scheduler.reconciliation.observedGym.energy=20;}
 ]){const bad=copy(plannedGym);mutate(bad);assert.equal(recovery.validSession(bad,clock,id),false);}
 clock=now+1000;
 const gymConfirm={playerId:id,record:gymDB.current,journalPending:false,decision:{kind:"confirm",started,index:0,action:step15,at:clock,estimatedCost:0}};
 assert.deepEqual(await gc.confirmTrainingAction(id,gymConfirm,true,()=>gymConfirm,()=>true,options),{status:"committed",generation:4,started,index:1,current:true});
 const once=readSession(gymDB.current);assert.deepEqual(once.gym,session.gym);assert.equal(once.completed[0],clock);
 assert.equal(once.confirmedSpend,0);assert.deepEqual(once.actions[0],step15);
 const noReview={playerId:id,record:gymDB.current,journalPending:false,decision:{kind:"confirm",started,index:1,action:tail,at:clock+10000,estimatedCost:0}};
 clock+=10000;await assert.rejects(()=>gc.confirmTrainingAction(id,noReview,true,()=>noReview,()=>true,options),/Fresh scheduler review/);
 // Same-name changed cost after the first confirmation. Reconstruct
 // the second row from the actual new Energy/stat, not old projection.
 c={...c,record:gymDB.current};for(const v of Object.values(sources))v.at=clock-1000;
 sources.gym.data={name:"Gym",energy:25};
 sources.bars.data.energy=105;sources.battleStats.data.stat=1010;
 const second={...step25,at:10,end:10,before:step15.after,after:{...step15.after,energy:80,stat:1025}};
 const i2={...gymIntent,index:1,remaining:[second]};
 const p2=await gp(i2);assert.deepEqual(p2.decision.policy.gym,{name:"Gym",energy:25});
 const rollback=await gp(i2);gymDB.afterPut(()=>{sources.gym.data.energy=50;});
 await assert.rejects(()=>gh.commit(rollback,true),/changed/);gymDB.afterPut(null);sources.gym.data.energy=25;
 assert.deepEqual(await gh.commit(p2,true),{status:"committed",generation:5,started,index:1,current:true});
 const nextGym=readSession(gymDB.current);assert.deepEqual(nextGym.gym,session.gym);
 assert.deepEqual(nextGym.planChanges[0],gymReview);assert.deepEqual(nextGym.actions[0],step15);
 assert.deepEqual(nextGym.manualConfirmations,once.manualConfirmations);assert.equal(nextGym.completed[0],once.completed[0]);
 assert.equal(recovery.validSession(nextGym,clock,id),true);
 clock+=1000;const finalConfirm={playerId:id,record:gymDB.current,journalPending:false,decision:{kind:"confirm",started,index:1,action:second,at:clock,estimatedCost:null}};
 assert.deepEqual(await gc.confirmTrainingAction(id,finalConfirm,true,()=>finalConfirm,()=>true,options),{status:"committed",generation:6,started,index:2,current:true});
 const done=readSession(gymDB.current);assert.equal(done.index,2);assert.equal(done.confirmedSpend,0);assert.deepEqual(done.gym,session.gym);
 assert.deepEqual(done.actions,[step15,second]);assert.equal(recovery.validSession(done,clock,id),true);
 await g.verifyTrainingRecord(gymDB.current,id,options);gc.close();
 // Explicit release of a scheduler-originated calendar cutoff.
 reset();
 const trip={id:"trip-release",kind:"travel",title:"Trip",start:now+15000,end:now+30000,blocking:true,source:"manual"};
 const future={id:"later-personal",kind:"personal",title:"Later",start:now+180000,end:now+240000,blocking:true,source:"manual"};
 c=await fixture(options,{events:[trip,future]});
 const dlDB=db(c.record),dlConn=await g.open({indexedDB:dlDB.indexedDB});
 const dl=dlConn.guardedTrainingReviews({readContext:()=>c,lease,now:()=>clock},options);
 const release={...gi,releaseDeadline:{eventId:trip.id,attestedEnded:true}};
 await assert.rejects(()=>dl.preview(id,c,release),/release authority/);
 await dl.commit(await dl.preview(id,c,gi),true);
 const planned=readSession(dlDB.current),orig=copy(planned.planChanges[0]);assert.equal(planned.deadline,trip.start);
 c={...c,record:dlDB.current};
 clock=now+5000;for(const v of Object.values(sources))v.at=clock-1000;
 await assert.rejects(()=>dl.preview(id,c,release),/release authority/);
 clock=now+20000;for(const v of Object.values(sources))v.at=clock-1000;
 await assert.rejects(()=>dl.preview(id,c,release),/release authority|blocks training/);
 clock=now+35000;for(const v of Object.values(sources))v.at=clock-1000;
 await assert.rejects(()=>dl.preview(id,c,gi),/scheduler deadline/);
 await assert.rejects(()=>dl.preview(id,c,{...release,releaseDeadline:{eventId:trip.id,attestedEnded:false}}),/Explicit elapsed/);
 await assert.rejects(()=>dl.preview(id,c,{...release,releaseDeadline:{eventId:"missing",attestedEnded:true}}),/release authority/);
 await assert.rejects(()=>dl.preview(id,c,{...intent,releaseDeadline:release.releaseDeadline}),/Explicit elapsed/);
 sources.travel.at=trip.end-1;await assert.rejects(()=>dl.preview(id,c,release));sources.travel.at=clock-1000;
 const freshRelease=await dl.preview(id,c,release);
 assert.deepEqual(freshRelease.decision.reconciliation,{kind:"deadline-release",eventId:trip.id,priorDeadline:trip.start,originAt:orig.at,retainedCeiling:future.start,attestedEnded:true});
 const staleRelease=await dl.preview(id,c,release);sources.profile.data.status="hospital";
 await assert.rejects(()=>dl.commit(staleRelease,true),/changed/);sources.profile.data.status="okay";
 const midRelease=await dl.preview(id,c,release);dlDB.afterPut(()=>{sources.races.data.idle=false;});
 await assert.rejects(()=>dl.commit(midRelease,true),/changed/);dlDB.afterPut(null);sources.races.data.idle=true;
 assert.equal(dlDB.current.generation,3);
 assert.deepEqual(await dl.commit(freshRelease,true),{status:"committed",generation:4,started,index:0,current:true});
 const released=readSession(dlDB.current);
 assert.equal(released.deadline,future.start);assert.deepEqual(released.planChanges[0],orig);
 assert.equal(released.planChanges[1].before.deadline,trip.start);assert.equal(released.confirmedSpend,0);assert.equal(released.index,0);
 assert.equal(recovery.validSession(released,clock,id),true);
 const entry=released.planChanges[1],sched=entry.scheduler;
 for(const mutate of [
  x=>x.planChanges[1].scheduler.reconciliation.priorDeadline++,
  x=>x.planChanges[1].scheduler.reconciliation.originAt++,
  x=>x.planChanges[1].scheduler.reconciliation.retainedCeiling=null,
  x=>x.planChanges[1].scheduler.reconciliation.attestedEnded=false,
  x=>x.planChanges[1].scheduler.calendarRaw=JSON.stringify([future]),
  x=>x.planChanges[1].scheduler.calendarRaw=JSON.stringify([{...trip,title:"Edited"},future]),
  x=>x.planChanges[0].scheduler.policy.reservations.push({id:"tied",kind:"racing",start:trip.start,end:trip.end}),
  x=>{x.planChanges[1].after.deadline=null;x.deadline=null;}
 ]){const bad=copy(released);mutate(bad);assert.equal(recovery.validSession(bad,clock,id),false);}
 assert.equal(recovery.schedulerDeadline({...sched,calendarRaw:JSON.stringify([trip])},planned,entry.at,id,clock,trip.start),future.start);
 assert.throws(()=>recovery.schedulerDeadline({...sched,calendarRaw:JSON.stringify([future])},planned,entry.at,id,clock,trip.start),/release authority/);
 c={...c,record:dlDB.current};clock+=2000;for(const v of Object.values(sources))v.at=clock-1000;
 await assert.rejects(()=>dl.preview(id,c,release),/release authority/);dlConn.close();
 for(const originalDeadline of [null,now+180000,trip.start]){
  reset();c=await fixture(options,{events:[trip],retainedDeadline:originalDeadline});
  const b=db(c.record),conn2=await g.open({indexedDB:b.indexedDB});
  const h2=conn2.guardedTrainingReviews({readContext:()=>c,lease,now:()=>clock},options);
  await h2.commit(await h2.preview(id,c,gi),true);c={...c,record:b.current};
  clock=now+35000;for(const v of Object.values(sources))v.at=clock-1000;
  if(originalDeadline===trip.start)await assert.rejects(()=>h2.preview(id,c,release),/release authority/);
  else{
    await h2.commit(await h2.preview(id,c,release),true);
    const result=readSession(b.current);assert.equal(result.deadline,originalDeadline);
    assert.equal(recovery.validSession(result,clock,id),true);
  }
  conn2.close();
 }
 console.log("PASS composed guarded training review, scoped sources, single-use approval, exact CAS, rollback and changed-state reconciliation.");
 }finally{Date.now=realNow;}
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
