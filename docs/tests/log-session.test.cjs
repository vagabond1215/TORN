"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const session=new Function(read("log-collector.js")+"\n"+read("log-session.js")+"\nreturn tornLogSession;")();
async function run(){
 const copy=x=>JSON.parse(JSON.stringify(x)),deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
 let state={playerId:"1",generation:0,count:0,checkpoint:{revision:0,gap:null},blocked:null},epoch=1,verified=false,visible=true,now=Date.UTC(2026,10,28),opens=0,requests=0,commits=0,hold=null,entered=null;
 const api={idleLogSession:()=>{const old=epoch;const isCurrent=()=>old===epoch;return {playerId:"1",isCurrent,isVerified:()=>isCurrent()&&verified};},cancelIdleLog:()=>{},idleLogPage:async(cursor,options)=>{requests++;if(options.verifyOnly){verified=true;return {status:"verified"};}return {status:"ok",payload:{}};}};
 let companion={playerId:"1",count:2,revision:1};
 const open=async()=>{opens++;if(hold){entered.resolve();await hold.promise;}let closed=false;
  const check=g=>{if(closed||!g())throw Error("denied");};
  return {state:async(p,g)=>{check(g);return copy(state);},setConsent:async(p,reviewed,enabled,g)=>{check(g);if(JSON.stringify(state)!==JSON.stringify(reviewed))return {status:"stale"};state={...state,generation:state.generation+1,consent:enabled};return {status:"committed",state:copy(state)};},
   begin:async(p,g)=>{check(g);return {playerId:p,generation:state.generation,task:{cursor:null}};},
   commit:async(ticket,p,g)=>{check(g);commits++;if(ticket.generation!==state.generation)return {status:"stale"};state={...state,count:state.count+1};return {status:"committed",state:copy(state)};},
   invalidate:async(p,g)=>{check(g);state={...state,generation:state.generation+1,consent:false};return copy(state);},
   reviewSources:async(p,g)=>{check(g);return copy({api:state,companion});},
   purgeReviewed:async(p,reviewed,approved,g)=>{check(g);if(!approved||JSON.stringify(reviewed)!==JSON.stringify({api:state,companion}))return {status:"stale"};state={...state,generation:state.generation+1,consent:false,count:0};return {status:"purged",state:copy(state)};},
   close:()=>{closed=true;},abortPending:()=>{}};
 };
 const make=()=>session.create({api,openArchive:open,visible:()=>visible,clock:()=>now}),a=make(),b=make();
 assert.equal((await a.inspect()).status,"verification-required");assert.equal(opens,0);
 assert.equal((await a.start(null,false)).status,"not-authorized");
 assert.equal((await a.start(null,true)).status,"verification-required");
 assert.equal((await a.tick()).status,"verified-start-required");assert.equal(opens,0);
 assert.equal((await a.start(null,true)).status,"review-required");
 const review=(await a.inspect()).state,otherReview=(await b.inspect()).state;
 assert.equal((await a.start({...review,count:999},true)).status,"review-required");
 assert.equal((await a.start(review,true)).status,"ready");
 assert.equal(state.consent,true);
 assert.equal((await b.start(otherReview,true)).status,"stale");
 assert.equal((await b.start(otherReview,true)).status,"review-required");
 assert.equal((await b.pause()).status,"paused");
 assert.equal((await a.tick()).status,"archive-changed");assert.equal(commits,0);
 const next=(await a.inspect()).state;assert.equal((await a.start(next,true)).status,"ready");
 assert.equal((await a.tick()).status,"saved");assert.equal(commits,1);
 a.stop();const reloaded=make();assert.equal((await reloaded.tick()).status,"idle");assert.equal(commits,1);
 const pendingReview=(await a.inspect()).state;hold=deferred();entered=deferred();
 const pending=a.start(pendingReview,true);await entered.promise;epoch++;a.lifecycle();hold.resolve();hold=null;
 assert.equal((await pending).status,"cancelled");assert.equal(state.generation,pendingReview.generation);
 assert.equal((await b.purge(null,false)).status,"not-authorized");assert.equal((await b.purge(true)).status,"not-authorized");
 const startOnly=(await b.inspect()).state;assert.equal((await b.purge(startOnly,true)).status,"review-required");
 const prior=(await b.inspectPurge()).state;companion={...companion,revision:2};
 assert.equal((await b.purge(prior,true)).status,"stale");assert.equal(state.count,1);
 assert.equal((await b.purge(prior,true)).status,"review-required");
 const rotated=(await b.inspectPurge()).state;epoch++;b.lifecycle();
 assert.equal((await b.purge(rotated,true)).status,"review-required");assert.equal(state.count,1);
 const hidden=(await b.inspectPurge()).state;visible=false;b.lifecycle();
 assert.equal((await b.purge(hidden,true)).status,"hidden");visible=true;
 assert.equal((await b.purge(hidden,true)).status,"review-required");
 const final=(await b.inspectPurge()).state;assert.equal((await b.purge(final,true)).status,"purged");assert.equal(state.count,0);
 assert.equal(companion.count,2);assert.equal(state.consent,false);
 assert.equal((await b.purge(final,true)).status,"review-required");
 const awaiting=(await a.inspect()).state;hold=deferred();entered=deferred();
 const starting=a.start(awaiting,true);await entered.promise;const pausing=a.pause();hold.resolve();hold=null;
 assert.equal((await starting).status,"cancelled");assert.equal((await pausing).status,"paused");assert.equal(state.consent,false);
 visible=false;assert.equal((await a.inspect()).status,"hidden");assert.equal((await a.pause()).status,"hidden");
 console.log("Durable Log session: explicit review and opt-in, verified owner, stale starts, cross-tab pause before open, reload no auto-start, epoch cancellation and confirmed purge passed.");
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
