"use strict";
// Real historical Guide assets from the recorded Pages deployment, served from
// Git objects without modifying the bytes. No production host or account.
const assert=require("node:assert/strict"),{execFileSync}=require("node:child_process");
const {readFile,mkdtemp,rm}=require("node:fs/promises"),{join}=require("node:path"),{tmpdir}=require("node:os");
const {chromium}=require("playwright-core");
const sha="3da23aaa01ef2ef60b7e93d3ed9aeb7971e4eaf4",id="123",build="a".repeat(40),secret="synthetic recovery phrase";
const source="https://historical.torn-fixture.invalid",destination="https://transactional.torn-target.invalid";
const current=["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store","account-backup"];
const git=(...args)=>execFileSync("git",args,{cwd:join(__dirname,"../../.."),maxBuffer:20*1024*1024,stdio:["ignore","pipe","ignore"]});
const types={html:"text/html",js:"text/javascript",css:"text/css",svg:"image/svg+xml",json:"application/json",png:"image/png",webp:"image/webp",ico:"image/x-icon"};
async function main(){
 const profile=await mkdtemp(join(tmpdir(),"torn-historical-"));let context,apiAttempts=0;
 const cache=new Map(),loaded=new Set();
 async function start(){
  context=await chromium.launchPersistentContext(profile,{channel:"chrome",ignoreDefaultArgs:["--no-sandbox"],serviceWorkers:"block"});
  await context.route("**/*",async route=>{
   const u=new URL(route.request().url());
   if(![source,destination].includes(u.origin)){if(u.hostname==="api.torn.com")apiAttempts++;return route.abort();}
   if(u.pathname==="/fixture")return route.fulfill({contentType:"text/html",body:"<!doctype html><title>Synthetic current fixture</title>"+current.map(n=>'<script src="/fixture-current/'+n+'.js"></script>').join("")});
   if(u.pathname.startsWith("/fixture-current/")){
    const n=u.pathname.slice(17,-3);if(!u.pathname.endsWith(".js")||!current.includes(n))return route.abort();
    return route.fulfill({contentType:"text/javascript",body:await readFile(join(__dirname,"../..",n+".js"))});
   }
   if(u.origin!==source)return route.abort();
   const path=decodeURIComponent(u.pathname).replace(/^\/+/,"")||"index.html";
   if(!/^[A-Za-z0-9_./-]+$/.test(path)||path.split("/").includes(".."))return route.abort();
   if(!cache.has(path)){try{cache.set(path,git("show",sha+":docs/"+path));}catch{cache.set(path,null);}}
   const bytes=cache.get(path);if(!bytes)return route.abort();loaded.add(path);
   return route.fulfill({contentType:types[path.split(".").pop()]||"application/octet-stream",body:bytes});
  });
 }
 async function fixture(origin,playerId=id){
  const tab=await context.newPage();await tab.goto(origin+"/fixture");
  await tab.evaluate(({id,build,source,secret})=>{
   const g=tornAccountTransactionStore,guard=()=>true,cfg={store:localStorage,readContext:()=>({playerId:id,build,origin:location.origin,epoch:"fixture-epoch",visible:true}),guard,legacyOrigin:source,build};
   window.f={g,guard,async start(){this.db=await g.open();this.m=this.db.migrationReviews(localStorage,build,guard);this.gate=await g.openAuthorityReview(cfg);},
    async review(){this.r=await this.m.preview(id);return this.r.receipt;},async commit(){return this.m.commit(this.r,true);},
    async read(){return (await this.db.read(id,guard)).record;},async status(){return this.gate.inspect();},async deny(){try{await this.gate.requireOperational();return false;}catch(e){return /authority HOLD/.test(e.message);}},
    async export(){const record=await this.read(),r=await this.db.readPortableBackup(id,record,guard);return tornAccountBackup.createTransactionalCodec().encrypt(id,r.record,secret);},
    async import(raw){const r=this.db.portableRestoration(localStorage,guard),v=await r.preview(id,raw,secret);return r.commit(v,true);},
    async rows(){return new Promise((resolve,reject)=>{const req=indexedDB.open(g.DB_NAME,g.VERSION);req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,tx=db.transaction("accounts","readonly"),all=tx.objectStore("accounts").getAll();tx.oncomplete=()=>{db.close();resolve(all.result);};tx.onabort=()=>{db.close();reject(tx.error);};};});}
   };
  },{id:playerId,build,source,secret});
  await tab.evaluate(()=>f.start());return tab;
 }
 async function gate(tab,status,isolation){const v=await tab.evaluate(()=>f.status());assert.equal(v.status,status);assert.equal(v.isolation,isolation);assert.equal(v.mode,"hold");assert.equal(v.canReadOperational,false);assert.equal(v.canWrite,false);assert.equal(v.allowLegacyFallback,false);assert.equal(await tab.evaluate(()=>f.deny()),true);}
 try{
  assert.equal(git("rev-parse",sha+"^{commit}").toString().trim(),sha);
  await start();const old=await context.newPage();await old.goto(source+"/index.html",{waitUntil:"load"});
  assert.equal(await old.evaluate(()=>typeof write==="function"&&typeof tornAccountRevisions==="object"&&typeof tornRoadmap==="object"),true);
  assert.ok(loaded.has("index.html")&&loaded.has("guide.js")&&loaded.has("roadmap.js")&&loaded.has("account-storage.js")&&loaded.has("account-revisions.js"));
  const scripts=await old.evaluate(()=>[...document.scripts].filter(x=>x.src).map(x=>new URL(x.src).pathname.replace(/^\//,"")));
  assert.ok(scripts.length>40);for(const path of scripts)assert.ok(loaded.has(path),"Historical script not loaded: "+path);
  assert.equal(loaded.has("account-transaction-store.js"),false);
  const ver=await context.newCDPSession(old);try{console.log("Browser "+(await ver.send("Browser.getVersion")).product);}finally{await ver.detach();}
  // Assisted identity only: no key or synthetic API response. The deployed
  // document and its checklist event handler perform the actual writes.
  await old.evaluate(()=>{activeProfile="123";activePlayerName="Synthetic";tornGuideApi.state.identity={id:123,name:"Synthetic"};location.hash="checklist";});
  const box=old.locator('.checklist input[type="checkbox"]').first();await box.waitFor({state:"visible"});
  const name=await box.getAttribute("name"),key="torn-city-guide:v1:profile:123:task:"+name;
  assert.ok(name);assert.equal(await box.isChecked(),false);await box.check();
  assert.equal(await old.evaluate(k=>localStorage.getItem(k),key),"done");
  // Navigate to the historical Calendar settings UI; no connected API is
  // manufactured. The owner state above is synthetic local test assistance.
  await old.evaluate(()=>{location.hash="calendar";});
  const openSettings=()=>old.locator('#topic-view [data-activity-settings]').first().click();
  const dialog=old.locator('.activity-settings-dialog[open]');
  await openSettings();await dialog.locator('[name="rehabMinutes"]').fill("45");
  await dialog.locator('button[type="submit"]').click();await dialog.waitFor({state:"hidden"});
  const settingsKey="torn-city-guide:activity-settings:123";
  const initialSettings=await old.evaluate(k=>localStorage.getItem(k),settingsKey);
  assert.equal(JSON.parse(initialSettings).rehabMinutes,45);
  assert.equal(await old.evaluate(k=>tornAccountStorage.sectionForKey("123",k),settingsKey),"calendar-settings");
  // Historical revision capture is called explicitly: the actual client is
  // disconnected from Torn. Calendar and ledger are synthetic fixture data.
  await old.evaluate(async()=>{
   const p="torn-city-guide:";tornAccountStorage.trackedWrite(localStorage,"123",p+"activity-events:123","[]");
   tornAccountStorage.trackedWrite(localStorage,"123",p+"activity-spend-ledger:123","[]");
   await tornAccountRevisions.capture(localStorage,"123",()=>true);
  });
  const a=await fixture(source),d=await fixture(destination);
  await a.evaluate(async()=>{const s=tornAccountStorage.snapshot(localStorage,"123"),manifest=tornAccountRevisions.read(localStorage,"123");localStorage.setItem("torn-city-guide:calendar-lineage:v1:123",JSON.stringify(await tornCalendarLineage.initialize({...s,manifest},"123")));});
  await gate(a,"uninitialized","same-origin-unfenced");assert.deepEqual(await a.evaluate(()=>f.rows()),[]);
  const documentIdentity=await old.evaluate(()=>{window.historicalFixtureToken=crypto.randomUUID();return {token:window.historicalFixtureToken,timeOrigin:performance.timeOrigin};});
  await openSettings();assert.equal(await dialog.locator('[name="rehabMinutes"]').inputValue(),"45");
  const session=await context.newCDPSession(old);await session.send("Page.setWebLifecycleState",{state:"frozen"});
  await a.evaluate(()=>f.review());assert.equal((await a.evaluate(()=>f.commit())).status,"committed");
  const sourceRows=await a.evaluate(()=>f.rows()),record=await a.evaluate(()=>f.read());
  assert.equal(sourceRows.length,2);assert.equal(record.generation,1);assert.equal(sourceRows.find(x=>x.playerId==="migration:123").generation,1);
  assert.equal(record.bundle.records.find(x=>x.section==="calendar-settings").value,initialSettings);
  await gate(a,"reviewed-copy","same-origin-unfenced");
  const encrypted=await a.evaluate(()=>f.export());assert.equal((await d.evaluate(v=>f.import(v),encrypted)).status,"committed");
  const destRows=await d.evaluate(()=>f.rows());assert.deepEqual(await d.evaluate(()=>f.read()),record);assert.equal(destRows.length,1);
  await gate(d,"cross-origin-transfer-unverified","separate-origin-unverified");
  await session.send("Page.setWebLifecycleState",{state:"active"});
  assert.deepEqual(await old.evaluate(()=>({token:window.historicalFixtureToken,timeOrigin:performance.timeOrigin})),documentIdentity);
  // This save runs in the same historical dialog opened before suspension.
  await dialog.locator('[name="rehabMinutes"]').fill("60");
  await dialog.locator('button[type="submit"]').click();await dialog.waitFor({state:"hidden"});
  const changedSettings=await old.evaluate(k=>localStorage.getItem(k),settingsKey);
  assert.equal(JSON.parse(changedSettings).rehabMinutes,60);assert.notEqual(changedSettings,initialSettings);
  assert.equal(await old.evaluate(k=>localStorage.getItem(k),key),"done");
  // Capture is explicit assistance for the disconnected synthetic identity;
  // establish settings divergence before changing the checklist.
  await old.evaluate(()=>tornAccountRevisions.capture(localStorage,"123",()=>true));
  await gate(a,"legacy-diverged","same-origin-unfenced");await gate(d,"cross-origin-transfer-unverified","separate-origin-unverified");
  assert.deepEqual(await a.evaluate(()=>f.rows()),sourceRows);assert.deepEqual(await d.evaluate(()=>f.rows()),destRows);
  await old.evaluate(()=>{location.hash="checklist";});await box.waitFor({state:"visible"});await box.uncheck();
  assert.equal(await old.evaluate(k=>localStorage.getItem(k),key),null);
  await old.evaluate(()=>tornAccountRevisions.capture(localStorage,"123",()=>true));
  await gate(a,"legacy-diverged","same-origin-unfenced");await gate(d,"cross-origin-transfer-unverified","separate-origin-unverified");
  assert.deepEqual(await a.evaluate(()=>f.rows()),sourceRows);assert.deepEqual(await d.evaluate(()=>f.rows()),destRows);
  assert.equal(await d.evaluate(()=>localStorage.length),0);assert.equal(apiAttempts,0);await session.detach();
  await context.close();context=null;await start();
  const ar=await fixture(source),dr=await fixture(destination);
  await gate(ar,"legacy-diverged","same-origin-unfenced");await gate(dr,"cross-origin-transfer-unverified","separate-origin-unverified");
  assert.deepEqual(await ar.evaluate(()=>f.rows()),sourceRows);assert.deepEqual(await dr.evaluate(()=>f.rows()),destRows);
  assert.equal((await ar.evaluate(()=>f.read())).generation,1);assert.equal((await dr.evaluate(()=>f.read())).generation,1);
  assert.equal(await ar.evaluate(k=>localStorage.getItem(k),key),null);
  assert.equal(await ar.evaluate(k=>localStorage.getItem(k),settingsKey),changedSettings);assert.equal(apiAttempts,0);
  // Each route below gets a different owner, reviewed pair, historical
  // document and browser restart. One prior divergence cannot prove another.
  async function writerScenario(playerId,kind){
   const historical=await context.newPage();await historical.goto(source+"/index.html",{waitUntil:"load"});
   await historical.evaluate(playerId=>{
    activeProfile=playerId;activePlayerName="Synthetic";tornGuideApi.state.identity={id:Number(playerId),name:"Synthetic"};location.hash="calendar";
   },playerId);
   const scope=historical.locator("#topic-view");await scope.locator('[data-activity-view="agenda"]').waitFor({state:"visible"});
   let key,section,before,after;
   if(kind==="view"){
    key="torn-city-guide:activity-settings:"+playerId;section="calendar-settings";
    await scope.locator('[data-activity-view="week"]').click();
    before=await historical.evaluate(k=>localStorage.getItem(k),key);assert.equal(JSON.parse(before).view,"week");
   }else if(kind==="timeline"){
    // The deployed Calendar has only agenda/week/month. Verify each actual
    // mode has no controls, then mount the unmodified historical component
    // and its own event handler as an explicitly assisted component probe.
    for(const mode of ["agenda","week","month"]){
     await scope.locator('[data-activity-view="'+mode+'"]').click();
     assert.equal(await scope.locator('[data-activity-timeline-hours]').count(),0);
    }
    await historical.evaluate(()=>{
     const host=document.createElement("section");host.id="fixture-historical-timeline";
     host.innerHTML=tornActivityScheduler.renderModeTimeline([],Date.now(),null,null,"calendar");
     document.querySelector("#topic-view").append(host);tornActivityScheduler.timelineInteraction(host);
    });
    key="torn-city-guide:activity-timeline-controls:"+playerId;section="timeline-controls";
    await historical.locator('#fixture-historical-timeline [data-activity-timeline-hours="24"]').click();
    before=await historical.evaluate(k=>localStorage.getItem(k),key);assert.deepEqual(JSON.parse(before),{hours:24,scroll:true});
   }else{
    // The rail is normally hidden without a connected account. Expose the
    // unmodified actual controls using a synthetic connection flag only;
    // no credential, fake API response, or API request is supplied.
    await historical.evaluate(()=>{tornGuideApi.isConnected=()=>true;tornRightRail.render();});
    key="torn-city-guide:rail-schedule-view:"+playerId;section=null;
    await historical.locator('[data-rail-hours="36"]').click();
    await historical.locator('[data-rail-view="agenda"]').click();
    await historical.locator('[data-rail-days="2"]').click();
    before=await historical.evaluate(k=>localStorage.getItem(k),key);
    assert.deepEqual(JSON.parse(before),{view:"agenda",hours:36,agendaDays:2});
   }
   assert.equal(await historical.evaluate(({playerId,key})=>tornAccountStorage.sectionForKey(playerId,key),{playerId,key}),section);
   await historical.evaluate(async playerId=>{
    const p="torn-city-guide:";tornAccountStorage.trackedWrite(localStorage,playerId,p+"activity-events:"+playerId,"[]");
    tornAccountStorage.trackedWrite(localStorage,playerId,p+"activity-spend-ledger:"+playerId,"[]");
    await tornAccountRevisions.capture(localStorage,playerId,()=>true);
   },playerId);
   const src=await fixture(source,playerId),dst=await fixture(destination,playerId);
   await src.evaluate(async playerId=>{const s=tornAccountStorage.snapshot(localStorage,playerId),manifest=tornAccountRevisions.read(localStorage,playerId);localStorage.setItem("torn-city-guide:calendar-lineage:v1:"+playerId,JSON.stringify(await tornCalendarLineage.initialize({...s,manifest},playerId)));},playerId);
   await gate(src,"uninitialized","same-origin-unfenced");
   const doc=await historical.evaluate(()=>{window.writerToken=crypto.randomUUID();return {token:window.writerToken,timeOrigin:performance.timeOrigin};});
   const cd=await context.newCDPSession(historical);await cd.send("Page.setWebLifecycleState",{state:"frozen"});
   await src.evaluate(()=>f.review());assert.equal((await src.evaluate(()=>f.commit())).status,"committed");
   const durable=await src.evaluate(()=>f.rows()),copied=await src.evaluate(()=>f.read());
   assert.equal(copied.generation,1);
   if(kind==="rail"){
    assert.equal(copied.bundle.records.some(x=>x.value===before),false);
    assert.equal(await src.evaluate(({playerId,key})=>tornAccountStorage.sectionForKey(playerId,key),{playerId,key}),null);
   }else assert.equal(copied.bundle.records.find(x=>x.section===section).value,before);
   assert.equal(durable.find(x=>x.playerId==="migration:"+playerId).generation,1);
   const raw=await src.evaluate(()=>f.export());assert.equal((await dst.evaluate(v=>f.import(v),raw)).status,"committed");
   const dest=await dst.evaluate(()=>f.rows());assert.deepEqual(await dst.evaluate(()=>f.read()),copied);
   await gate(src,"reviewed-copy","same-origin-unfenced");await gate(dst,"cross-origin-transfer-unverified","separate-origin-unverified");
   const baseline=kind==="rail"?await src.evaluate(playerId=>({snapshot:tornAccountStorage.snapshot(localStorage,playerId),manifest:localStorage.getItem(tornAccountRevisions.key(playerId))}),playerId):null;
   await cd.send("Page.setWebLifecycleState",{state:"active"});
   assert.deepEqual(await historical.evaluate(()=>({token:window.writerToken,timeOrigin:performance.timeOrigin})),doc);
   if(kind==="view")await scope.locator('[data-activity-view="month"]').click();
   else if(kind==="timeline")await historical.locator('#fixture-historical-timeline [data-activity-timeline-hours="36"]').click();
   else{
    await historical.locator('[data-rail-days="7"]').click();
    await historical.locator('[data-rail-view="timeline"]').click();
    await historical.locator('[data-rail-hours="48"]').click();
   }
   after=await historical.evaluate(k=>localStorage.getItem(k),key);assert.notEqual(after,before);
   if(kind==="view")assert.equal(JSON.parse(after).view,"month");
   else if(kind==="timeline")assert.deepEqual(JSON.parse(after),{hours:36,scroll:true});
   else assert.deepEqual(JSON.parse(after),{view:"timeline",hours:48,agendaDays:7});
   await historical.evaluate(playerId=>tornAccountRevisions.capture(localStorage,playerId,()=>true),playerId);
   if(kind==="rail")assert.deepEqual(await src.evaluate(playerId=>({snapshot:tornAccountStorage.snapshot(localStorage,playerId),manifest:localStorage.getItem(tornAccountRevisions.key(playerId))}),playerId),baseline);
   await gate(src,kind==="rail"?"reviewed-copy":"legacy-diverged","same-origin-unfenced");await gate(dst,"cross-origin-transfer-unverified","separate-origin-unverified");
   assert.deepEqual(await src.evaluate(()=>f.rows()),durable);assert.deepEqual(await dst.evaluate(()=>f.rows()),dest);await cd.detach();
   await context.close();context=null;await start();
   const reopened=await fixture(source,playerId),target=await fixture(destination,playerId);
   await gate(reopened,kind==="rail"?"reviewed-copy":"legacy-diverged","same-origin-unfenced");await gate(target,"cross-origin-transfer-unverified","separate-origin-unverified");
   if(kind==="rail")assert.deepEqual(await reopened.evaluate(playerId=>({snapshot:tornAccountStorage.snapshot(localStorage,playerId),manifest:localStorage.getItem(tornAccountRevisions.key(playerId))}),playerId),baseline);
   assert.deepEqual(await reopened.evaluate(()=>f.rows()),durable);assert.deepEqual(await target.evaluate(()=>f.rows()),dest);
   assert.equal((await reopened.evaluate(()=>f.read())).generation,1);assert.equal((await target.evaluate(()=>f.read())).generation,1);
   assert.equal(await reopened.evaluate(k=>localStorage.getItem(k),key),after);
   if(kind==="rail"){
    assert.equal(await target.evaluate(k=>localStorage.getItem(k),key),null);
    const resumed=await context.newPage();await resumed.goto(source+"/index.html",{waitUntil:"load"});
    await resumed.evaluate(playerId=>{activeProfile=playerId;activePlayerName="Synthetic";tornGuideApi.state.identity={id:Number(playerId),name:"Synthetic"};tornGuideApi.isConnected=()=>true;tornRightRail.render();},playerId);
    assert.equal(await resumed.locator('[data-rail-view="timeline"]').getAttribute("aria-pressed"),"true");
    assert.equal(await resumed.locator('[data-rail-hours="48"]').getAttribute("aria-pressed"),"true");
    await resumed.close();
   }
   assert.equal(apiAttempts,0);await reopened.close();await target.close();
   console.log("PASS historical "+kind+" writer isolation and restart"+(kind==="timeline"?" (assisted component mount; no reachable Calendar control)":""));
  }
  await writerScenario("124","view");await writerScenario("125","timeline");await writerScenario("126","rail");
  console.log("PASS deployed historical Guide activity-settings and checklist writers, frozen/resumed divergence, independent destination and restart");
 }finally{try{await context?.close();}finally{await rm(profile,{recursive:true,force:true,maxRetries:5});}}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
