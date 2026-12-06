"use strict";
const assert=require("node:assert/strict"),Ui=require("../log-owned-ui.js");
const defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
async function run(){
 let owner="idle",mode="legacy",active=false,reviewCount=0,ticks=0,starts=0,purges=0,pauses=0,closed=0,loads=0,hold=null,acquiring=null;
 const state={playerId:"1",generation:1,count:3,checkpoint:{revision:1}},combined={api:state,companion:{playerId:"1",count:2}};
 const worker={ownershipStatus:()=>owner,mode:()=>mode,active:()=>active,lifecycle:()=>{},
  acquire:async()=>{if(acquiring){owner="acquiring";await acquiring.promise;if(owner!=="acquiring")return {status:"cancelled"};}owner="owned";return {status:"acquired"};},
  release:async()=>{owner="draining";active=false;if(mode!=="legacy")mode="paused";if(hold)await hold.promise;owner="idle";return {status:"released"};},
  selectDurable:async()=>{mode="durable";return {status:"selected"};},
  inspect:async()=>{reviewCount++;return {status:"ready",state};},
  inspectPurge:async()=>({status:"ready",state:combined}),
  start:async(s,approved)=>{assert.equal(s.count,3);assert.equal(approved,true);starts++;active=true;return {status:"ready"};},
  pause:async()=>{pauses++;active=false;return {status:"paused"};},
  purge:async(s,approved)=>{assert.equal(s.api.count,3);assert.equal(s.companion.count,2);assert.equal(approved,true);purges++;return {status:"purged"};},
  tick:async()=>{ticks++;if(hold)await hold.promise;return {status:"saved"};}};
 const viewer={close:()=>{closed++;},lifecycle:()=>{},view:()=>({status:"not-loaded",rows:[]}),
  inspect:async()=>({status:"ready",review:combined}),
  refresh:async(approved,s)=>{assert.equal(approved,true);assert.equal(s.api.count,3);loads++;return {status:"loaded"};}};
 const m=Ui.create({worker,viewer});
 assert.equal(m.snapshot().controls.acquire,true);
 assert.equal((await m.action("confirm")).status,"unavailable");
 assert.equal((await m.tick()).status,"idle");
 assert.equal((await m.action("acquire")).status,"acquired");
 assert.equal((await m.action("select")).status,"selected");assert.equal(starts,0);
 assert.equal((await m.action("inspectStart")).status,"ready");assert.equal(reviewCount,1);
 const detached=m.snapshot().review;detached.state.count=99;
 assert.equal((await m.tick()).status,"idle");assert.equal(ticks,0);
 assert.equal((await m.action("confirm")).status,"ready");assert.equal(starts,1);
 assert.equal(m.snapshot().controls.inspectPurge,false);
 assert.equal((await m.action("pause")).status,"paused");assert.equal(pauses,1);
 assert.equal((await m.action("inspectPurge")).status,"ready");assert.equal(purges,0);
 assert.equal((await m.action("cancelReview")).status,"review-cancelled");
 assert.equal((await m.action("confirm")).status,"unavailable");
 await m.action("inspectPurge");assert.equal((await m.action("confirm")).status,"purged");assert.equal(purges,1);
 await m.action("inspectLoad");assert.equal((await m.action("confirm")).status,"loaded");assert.equal(loads,1);
 await m.action("inspectStart");owner="idle";m.lifecycle();assert.equal(m.snapshot().review,null);assert.equal((await m.action("confirm")).status,"unavailable");
 await m.action("acquire");hold=defer();const pending=m.tick();
 assert.equal(m.snapshot().controls.pause,false);
 assert.equal(m.snapshot().controls.release,true);
 const release=m.action("release");assert.equal(m.snapshot().ownership,"draining");
 hold.resolve();assert.equal((await pending).status,"cancelled");assert.equal((await release).status,"released");
 assert.equal(pauses,1);assert.ok(closed>0);assert.equal(m.snapshot().controls.acquire,true);
 hold=null;acquiring=defer();const a=m.action("acquire");assert.equal(m.snapshot().controls.release,true);
 await m.action("release");acquiring.resolve();assert.equal((await a).status,"cancelled");assert.equal(owner,"idle");
 console.log("Staged Log UI tests passed.");
}
module.exports=run;if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
