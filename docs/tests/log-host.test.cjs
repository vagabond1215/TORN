"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const Host=new Function(read("log-host.js")+"\nreturn tornLogHost;")();
async function run(){
 let ticks=0,builds=0,managed=0,ownedTicks=0,leaves=0,lifecycle=0,verified=false,visible=true,epoch=1,requests=0,auth=null,hold=null;
 const legacy={tick:now=>{ticks++;return now;},manageApiWorker:async()=>{managed++;}};
 const api={idleLogSession:()=>{const e=epoch;return {isCurrent:()=>epoch===e,isVerified:()=>verified&&epoch===e};},
 idleLogPage:async(c,a)=>{requests++;auth=a;if(hold)await hold;if(!a.isCurrent())return {status:"changed"};verified=true;return {status:"verified"};}};
 const model={tick:async()=>{ownedTicks++;return {status:"idle"};},leave:async()=>{leaves++;return {status:"released"};},lifecycle:()=>{lifecycle++;}};
 const build=()=>{builds++;return {model,mount:()=>{throw Error("not used in pure fixture");}};};
 const off=Host.create({enabled:false,legacy,api,build});
 assert.equal(off.state(),"disabled");assert.equal(off.tick(123),123);off.beforeRoute("log");off.lifecycle();off.pageHide();assert.equal(ticks,1);assert.equal(builds,0);assert.equal(managed,0);assert.equal(requests,0);
 const on=Host.create({enabled:true,legacy,api,build,visible:()=>visible});
 assert.equal(builds,1);assert.equal(on.state(),"staged");assert.equal((await on.tick()).status,"idle");assert.equal(ownedTicks,0);
 on.beforeRoute("log");await on.tick();assert.equal(ownedTicks,1);assert.equal(ticks,1);
 assert.equal((await on.verify()).status,"verified");assert.equal(auth.verifyOnly,true);assert.equal(requests,1);
 assert.equal((await on.verify()).status,"verified");assert.equal(requests,1);
 verified=false;let resolve;hold=new Promise(r=>resolve=r);
 const pending=on.verify();assert.equal((await on.verify()).status,"unavailable");
 on.beforeRoute("crime");assert.equal(leaves,1);assert.equal(auth.isCurrent(),false);resolve();
 assert.equal((await pending).status,"cancelled");assert.equal(verified,false);
 await on.tick();assert.equal(ownedTicks,1);on.beforeRoute("log");hold=null;
 visible=false;on.lifecycle();assert.equal((await on.verify()).status,"verification-required");
 visible=true;epoch++;on.lifecycle();assert.equal((await on.verify()).status,"verified");assert.ok(lifecycle>=3);
 on.beforeRoute("log");assert.equal(leaves,1);on.pageHide();assert.equal(leaves,2);
 const broken=Host.create({enabled:true,legacy,api,build:()=>{throw Error("missing module");}});
 assert.equal(broken.state(),"blocked");assert.equal(managed,1);await broken.tick();assert.equal(ticks,1);
 const guide=read("guide.js"),index=read("index.html");
 assert.ok(guide.includes("const DURABLE_LOG_ENABLED=false;"));
 assert.ok(guide.includes("tornFactionLedger.tick();tornEventsGuide.tick();logHost.tick();"));
 assert.ok(guide.includes("logHost.beforeRoute(route);"));
 assert.ok(guide.includes("logHost.mount(view);"));
 assert.ok(guide.includes('DURABLE_LOG_ENABLED&&logHost.state?.()!=="staged"'));
 // Pagehide retains route so the same document can resume on pageshow.
 on.lifecycle();await on.tick();assert.equal(ownedTicks,2);
 assert.ok(index.indexOf("./log-host.js")<index.indexOf("./guide.js"));
 for(const name of ["log-owned-worker","log-owned-ui","log-ownership","log-session","log-file-codec","log-archive","log-durable-view"])assert.ok(!index.includes("./"+name+".js"));
}
module.exports=run;if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
