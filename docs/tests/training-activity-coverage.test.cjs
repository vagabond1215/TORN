"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n+".js"),"utf8");
const {r,l,g,p}=new Function(["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store","training-activity-coverage"].map(read).join("\n")+"\nreturn {r:tornAccountRevisions,l:tornCalendarLineage,g:tornAccountTransactionStore,p:tornTrainingActivityCoverage};")();
const id="123",now=Date.now(),started=now-60000,stamp=now-1000,copy=x=>JSON.parse(JSON.stringify(x));
const before={energy:120,happy:4200,drug:0,booster:0,stat:1005};
const candy={type:"candy",at:0,end:0,quantity:1,energy:null,before,after:{...before,happy:4225,booster:1800},reason:null};
const train={type:"train",at:10,end:10,quantity:1,energy:10,before:candy.after,after:{...candy.after,energy:110,stat:1010},reason:null};
const xanax={type:"xanax",at:20,end:20,quantity:1,energy:null,before:train.after,after:{...train.after,energy:360,drug:25200},reason:null};
const session={version:1,label:"Happy jump",source:"optimal-budget",stat:"Strength",statKey:"strength",budget:900,excludeOwned:true,confirmedSpend:0,
 periods:[1,7,28].map(days=>({days,gain:null,value:null,energy:null,costs:null})),drugRisk:true,started,index:0,actions:[candy,train,xanax],cycleSpend:900,
 notBefore:started,completed:{},manualConfirmations:{},timing:{xanaxCD:25200,ecstasyCD:12900,boosterCap:86400,candyCD:1800,dvdCD:21600},gym:{name:"Gym",energy:10},maxEnergy:150};
const event={id:"trip",kind:"travel",title:"Future trip",start:now+3600000,end:now+7200000,blocking:true,source:"manual"};
const src=data=>({playerId:id,at:stamp,origin:"API",cached:false,error:false,failure:false,coverage:"complete",data});
async function fixture(options,{s=session,events=[event],targets=true,markers=[]}={}){
 const records=[{section:"training-session-review",value:JSON.stringify(s)},{section:"calendar-events",value:JSON.stringify(events)},{section:"activity-spend",value:"[]"},...(targets?[{section:"inventory-reserve-targets",value:'{"version":1,"targets":[]}'}]:[])].sort((a,b)=>a.section.localeCompare(b.section));
 const omitted=[],manifest=await r.observe(r.empty(id),{records,omitted,deleted:markers},id,options),lineage=await l.initialize({records,omitted,manifest},id,options);
 return {playerId:id,record:{version:1,playerId:id,generation:2,bundle:{records,omitted,markers,manifestRaw:JSON.stringify(manifest),lineageRaw:JSON.stringify(lineage)},trainingState:{kind:"active",stageRaw:null}},journalPending:false};
}
async function run(options={}){
 const original=await fixture(options),base={travel:src({home:true}),profile:src({status:"okay"}),races:src({idle:true}),itemCatalog:src({rows:[{id:206,name:"Xanax",type:"Drug"}]}),war:src({factionId:42,ranked:null}),oc:src({assignment:8,claims:[{id:"oc-8-10-0",itemId:206,quantity:2}]})};
 let c=copy(original),sources=copy(base),clock=now,current=true;
 const read=k=>{if(!sources[k])throw Error("Missing receipt");return copy(sources[k]);};
 const lease={playerId:id,isCurrent:()=>current,read,readActivity:read};
 const host=p.create({readContext:()=>c,lease,now:()=>clock,verifyOptions:options});
 const inspect=()=>host.inspect(id,c),reset=()=>{c=copy(original);sources=copy(base);clock=now;current=true;};
 assert.throws(()=>p.forProduction(),/not installed/);assert.throws(()=>p.create({}),/host/);
 const a=await inspect(),d=a.report.domains;
 assert.equal(a.report.generation,2);assert.equal(a.report.index,0);
 assert.deepEqual(Object.keys(d).filter(k=>d[k].complete),["training","war","travel","racing","rehab","oc"]);
 assert.deepEqual(d.training.claims,[{id:"training:2",itemId:206,quantity:1}]);
 assert.deepEqual(d.oc.claims,base.oc.data.claims);
 assert.deepEqual(d.travel.intervals,[{id:"calendar:trip",kind:"travel",start:event.start,end:event.end,calendarId:"trip"}]);
 assert.equal(Object.isFrozen(d.training.claims[0]),true);assert.deepEqual(c,original);
 assert.equal(a.assertCurrent(),true);await assert.rejects(()=>host.prepare(id,c),/Incomplete/);
 for(const k of ["crime","events","general"]){assert.equal(d[k].complete,false);assert.ok(d[k].reason);}
 for(const [k,domain] of [["war","war"],["oc","oc"],["races","racing"],["travel","travel"],["profile","travel"],["itemCatalog","training"]]){
  reset();delete sources[k];assert.equal((await inspect()).report.domains[domain].complete,false);
 }
 reset();sources.races.data.idle=false;assert.equal((await inspect()).report.domains.racing.complete,false);
 reset();sources.travel.data.home=false;const away=(await inspect()).report.domains;assert.equal(away.travel.complete,false);assert.equal(away.rehab.complete,false);
 reset();sources.oc.cached=true;assert.equal((await inspect()).report.domains.oc.complete,false);
 reset();sources.war.playerId="456";assert.equal((await inspect()).report.domains.war.complete,false);
 reset();sources.races.at=now-120001;assert.equal((await inspect()).report.domains.racing.complete,false);
 reset();sources.oc.at=now+1;assert.equal((await inspect()).report.domains.oc.complete,false);
 reset();c=await fixture(options,{targets:false});await assert.rejects(inspect,/Missing authoritative/);
 reset();sources.itemCatalog.data.rows.push({id:999,name:"XANAX",type:"Drug"});assert.equal((await inspect()).report.domains.training.complete,false);
 reset();c=await fixture(options,{events:[{...event,id:"rehab",kind:"rehab",start:now-10000,end:now-1,rehabBaseline:{count:1,cost:100,at:now-11000}}]});
 assert.equal((await inspect()).report.domains.rehab.complete,false);
 reset();const changed=await inspect();sources.oc.data.claims[0].quantity++;assert.throws(()=>changed.assertCurrent(),/receipt changed/);
 reset();const stale=await inspect();c.record.generation++;assert.throws(()=>stale.assertCurrent(),/changed/);
 reset();const expired=await inspect();clock=now+5001;assert.throws(()=>expired.assertCurrent(),/expired/);
 reset();const epoch=await inspect();current=false;assert.throws(()=>epoch.assertCurrent(),/epoch/);
 reset();c.journalPending=true;await assert.rejects(inspect,/hold/);
 reset();c.record.bundle.records.find(x=>x.section==="inventory-reserve-targets").value='{"version":1,"targets":[{"id":206,"purpose":"War","target":4}]}';await assert.rejects(inspect,/digest/);
 reset();sources.oc.at=now-119999;assert.equal((await inspect()).expiresAt,now+1);
 reset();sources.oc.data.claims.push(copy(sources.oc.data.claims[0]));assert.equal((await inspect()).report.domains.oc.complete,false);
 console.log("PASS derived activity coverage: exact verified record, live receipt scope, future commitments and explicit unresolved domains.");
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
