"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const O=new Function(["log-ownership.js","log-worker-switch.js","log-collector.js","log-session.js","log-owned-worker.js"].map(read).join("\n")+"\nreturn tornLogOwnedWorker;")();
const defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
async function run(){
 const held=new Set(),locks={async request(name,opts,cb){if(held.has(name))return cb(null);held.add(name);try{return await cb({name});}finally{held.delete(name);}}};
 const copy=x=>JSON.parse(JSON.stringify(x));
 let state={playerId:"1",generation:0,count:0,consent:false,checkpoint:{revision:0,gap:null},blocked:null},commits=0,opens=0,holdCommit=null,entered=null;
 const companion={playerId:"1",count:2,revision:1};
 const openArchive=async()=>{opens++;return {state:async(p,g)=>{assert.ok(g());return copy(state);},
   setConsent:async(p,review,yes,g)=>{assert.ok(g());if(JSON.stringify(state)!==JSON.stringify(review))return {status:"stale"};state={...state,generation:state.generation+1,consent:yes};return {status:"committed",state:copy(state)};},
   begin:async(p,g)=>{assert.ok(g());return {generation:state.generation,task:{cursor:null}};},
   commit:async(t,p,g)=>{if(holdCommit){entered.resolve();await holdCommit.promise;}if(!g())throw Error("fenced");commits++;state={...state,count:state.count+1};return {status:"committed",state:copy(state)};},
   invalidate:async(p,g)=>{assert.ok(g());state={...state,generation:state.generation+1,consent:false};return copy(state);},
   reviewSources:async(p,g)=>{assert.ok(g());return copy({api:state,companion});},
   purgeReviewed:async()=>{throw Error("must not purge");},abortPending:()=>{},close:()=>{}}};
 const now=Date.now();
 const tab=()=>{
   let epoch=1,visible=true,verified=true,requests=0,cancels=0,hold=null,auth=null;
   const api={isConnected:()=>true,state:{identity:{id:1}},idleLogSession:()=>{const e=epoch;return {playerId:"1",isCurrent:()=>e===epoch,isVerified:()=>verified&&e===epoch};},
     idleLogPage:async(c,a)=>{requests++;auth=a;if(hold)await hold.promise;return {status:"ok",payload:{log:[{id:"row"+requests,timestamp:Math.floor(now/1000),details:{title:"Crime success",category:"Crimes"}}]}};},cancelIdleLog:()=>{cancels++;}};
   const win={addEventListener:()=>{},dispatchEvent:()=>{}},doc={visibilityState:"visible",addEventListener:()=>{},getElementById:()=>null};
   const legacy=new Function("tornGuideApi","window","document","location","Event",read("log-guide.js")+"\nreturn tornLogGuide;")(api,win,doc,{hash:"#other"},class {});
   const controller=O.create({api,legacy,openArchive,locks,visible:()=>visible,clock:()=>now});
   return {controller,legacy,requests:()=>requests,cancels:()=>cancels,auth:()=>auth,hide:()=>{visible=false;controller.lifecycle();},show:()=>{visible=true;},change:()=>{epoch++;controller.lifecycle();},hold:h=>hold=h};
 };
 const a=tab(),b=tab(),A=a.controller,B=b.controller;
 assert.equal((await A.acquire(false)).status,"not-authorized");
 assert.equal((await A.tick(now)).status,"not-owned");
 await a.legacy.tick(now);assert.equal(a.requests(),0);
 assert.equal((await A.acquire(true)).status,"acquired");
 assert.equal((await B.acquire(true)).status,"occupied");
 await A.tick(now);assert.equal(a.requests(),1);assert.ok(a.legacy.render().includes("API 1"));
 assert.equal(a.auth().isCurrent(),false);
 const delayed=defer();a.hold(delayed);const late=A.tick(now+600000);
 await Promise.resolve();assert.equal(a.requests(),2);
 a.hide();a.show();assert.equal(a.auth().isCurrent(),false);
 assert.equal((await B.acquire(true)).status,"occupied");
 delayed.resolve();assert.equal((await late).status,"cancelled");
 await A.release();assert.ok(a.legacy.render().includes("API 1"));assert.equal(a.cancels(),0);
 assert.equal((await B.acquire(true)).status,"acquired");
 assert.equal((await B.selectDurable(true)).status,"selected");
 assert.equal(opens,0);await B.tick(now);assert.equal(b.requests(),0);
 const review=await B.inspect();assert.equal(review.status,"ready");
 b.change();await B.release();assert.equal(B.mode(),"paused");
 assert.equal((await B.acquire(true)).status,"acquired");
 assert.equal((await B.selectDurable(true)).status,"selected");
 assert.equal((await B.start(review.state,true)).status,"review-required");
 const fresh=await B.inspect();assert.equal((await B.start(fresh.state,true)).status,"ready");
 holdCommit=defer();entered=defer();const saving=B.tick(now);await entered.promise;
 assert.equal((await B.pause()).status,"busy");
 assert.equal((await A.acquire(true)).status,"occupied");
 b.hide();b.show();assert.equal(b.auth().isCurrent(),false);
 assert.equal((await A.acquire(true)).status,"occupied");
 holdCommit.resolve();assert.equal((await saving).status,"cancelled");
 await B.release();assert.equal(commits,0);assert.equal(b.cancels(),0);
 assert.equal(state.count,0);assert.equal(B.mode(),"paused");
 assert.equal((await B.acquire(true)).status,"acquired");
 assert.equal((await B.selectDurable(true)).status,"selected");
 const again=await B.inspect();assert.equal((await B.start(again.state,true)).status,"ready");
 const purge=await B.inspectPurge();assert.equal(purge.status,"ready");
 assert.equal((await B.pause()).status,"paused");assert.equal(state.consent,false);
 assert.equal((await B.purge(purge.state,true)).status,"review-required");
 await B.release();assert.equal(held.size,0);
 assert.equal(companion.count,2);assert.equal(a.cancels()+b.cancels(),0);
 console.log("Staged owned worker composition passed.");
}
module.exports=run;if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
