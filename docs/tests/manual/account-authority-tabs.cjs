"use strict";
// Disposable browser acceptance: no live Guide, account, API, or user profile.
// All HTTPS documents are fulfilled locally by a context-scoped route.
// The .invalid origins are intentionally distinct, including different sites.
const assert=require("node:assert/strict");
const {readFile,mkdtemp,rm}=require("node:fs/promises");
const {tmpdir}=require("node:os");
const {join}=require("node:path");
const {chromium}=require("playwright-core");
const legacy="https://legacy.torn-authority-fixture.invalid";
const destination="https://destination.torn-authority-target.invalid";
const id="123",build="a".repeat(40),secret="synthetic acceptance recovery phrase";
const base=["training-recovery","account-storage","account-revisions","account-calendar-lineage"];
const modern=[...base,"account-transaction-store","account-backup"];
const chrome={channel:"chrome",ignoreDefaultArgs:["--no-sandbox"],serviceWorkers:"block"};
const synthetic={id,build,legacy,secret};
async function route(context){
 const scripts=Object.fromEntries(await Promise.all(modern.map(async n=>[n,await readFile(join(__dirname,"../..",n+".js"),"utf8")])));
 await context.route("**/*",async r=>{
  const u=new URL(r.request().url());
  if(![legacy,destination].includes(u.origin)||u.search||u.hash)return r.abort();
  if(u.pathname==="/old"&&u.origin===legacy||u.pathname==="/new"){
   const names=u.pathname==="/old"?base:modern;
   return r.fulfill({contentType:"text/html",body:"<!doctype html><meta charset=utf-8><title>Synthetic authority fixture</title>"+names.map(n=>'<script src="/'+n+'.js"></script>').join("")});
  }
  const name=u.pathname.slice(1,-3);
  if(u.pathname.endsWith(".js")&&Object.hasOwn(scripts,name))return r.fulfill({contentType:"text/javascript",body:scripts[name]});
  return r.abort();
 });
}
async function page(context,origin,path="/new"){
 const tab=await context.newPage();await tab.goto(origin+path);
 assert.equal(await tab.evaluate(()=>location.origin),origin);
 assert.equal(await tab.evaluate(()=>isSecureContext&&!!crypto.subtle&&!!indexedDB),true);
 return tab;
}
async function install(tab,playerId=id,appBuild=build){
 await tab.evaluate(({id,build,legacy,secret})=>{
  const a=tornAccountStorage,r=tornAccountRevisions,l=tornCalendarLineage,g=tornAccountTransactionStore;
  let epoch="e1",visible=true,runtimeBuild=build;
  const guard=()=>true,readContext=()=>({playerId:id,build:runtimeBuild,origin:location.origin,epoch,visible});
  const cfg={store:localStorage,readContext,guard,legacyOrigin:legacy,build};
  window.testAuthority={g,guard,open:()=>g.openAuthorityReview(cfg),
   async connect(){this.db=await g.open();this.m=this.db.migrationReviews(localStorage,build,guard);},
   async read(){return (await this.db.read(id,guard)).record;},
   async preview(){this.review=await this.m.preview(id);return this.review.receipt;},
   async commit(){return this.m.commit(this.review,true);},
   rotate(){epoch="e2";},hide(){visible=false;},show(){visible=true;},setBuild(v){runtimeBuild=v;},
   async export(){const v=await this.read();const reviewed=await this.db.readPortableBackup(id,v,guard);return tornAccountBackup.createTransactionalCodec().encrypt(id,reviewed.record,secret);},
   async import(raw){const restore=this.db.portableRestoration(localStorage,guard);const v=await restore.preview(id,raw,secret);return restore.commit(v,true);},
   async inspect(){return this.gate.inspect();},async hold(){try{await this.gate.requireOperational();return false;}catch(e){return /authority HOLD/.test(e.message);}},
   async rawRows(){return new Promise((resolve,reject)=>{
    const req=indexedDB.open(g.DB_NAME,g.VERSION);req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{const db=req.result,tx=db.transaction("accounts","readonly"),all=tx.objectStore("accounts").getAll();tx.oncomplete=()=>{db.close();resolve(all.result);};tx.onabort=()=>{db.close();reject(tx.error);};};
   });},
  };
 },{...synthetic,id:playerId,build:appBuild});
}
async function seed(old,playerId=id){
 await old.evaluate(id=>{
  const p="torn-city-guide:";
  localStorage.setItem(p+"activity-events:"+id,"[]");localStorage.setItem(p+"activity-spend-ledger:"+id,"[]");
  localStorage.setItem(p+"v1:profile:"+id+":notes:gym","original");
  return (async()=>{
   const snap=tornAccountStorage.snapshot(localStorage,id),manifest=await tornAccountRevisions.observe(tornAccountRevisions.empty(id),snap,id);
   localStorage.setItem(tornAccountRevisions.key(id),JSON.stringify(manifest));
   localStorage.setItem(p+"calendar-lineage:v1:"+id,JSON.stringify(await tornCalendarLineage.initialize({...snap,manifest},id)));
  })();
 },playerId);
}
async function legacyChange(old,value){
 await old.evaluate(async({id,value})=>{
  const r=tornAccountRevisions,previous=JSON.parse(localStorage.getItem(r.key(id)));
  localStorage.setItem("torn-city-guide:v1:profile:"+id+":notes:gym",value);
  localStorage.setItem(r.key(id),JSON.stringify(await r.observe(previous,tornAccountStorage.snapshot(localStorage,id),id)));
 },{id,value});
}
async function gate(tab,status,isolation){
 const v=await tab.evaluate(()=>testAuthority.inspect());
 assert.equal(v.status,status);assert.equal(v.isolation,isolation);
 assert.equal(v.mode,"hold");assert.equal(v.canReadOperational,false);assert.equal(v.canWrite,false);assert.equal(v.allowLegacyFallback,false);
 assert.equal(await tab.evaluate(()=>testAuthority.hold()),true);
}
const same="same-origin-unfenced",separate="separate-origin-unverified";
const rows=tab=>tab.evaluate(()=>testAuthority.rawRows());
// Direct fixture corruption models damaged disk state, never an operational route.
async function damage(tab,playerId,kind){
 await tab.evaluate(({playerId,kind})=>new Promise((resolve,reject)=>{
  const request=indexedDB.open(testAuthority.g.DB_NAME,testAuthority.g.VERSION);
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result,tx=db.transaction("accounts","readwrite"),store=tx.objectStore("accounts"),key="migration:"+playerId;
   if(kind==="missing-receipt")store.delete(key);
   else if(kind==="missing-account")store.delete(playerId);
   else{
    const get=store.get(key);
    get.onsuccess=()=>{const r=get.result;
     if(kind==="malformed")delete r.sourceDigest;
     else if(kind==="foreign-owner")r.owner="999";
     else if(kind==="incompatible-schema")r.schema++;
     else if(kind==="invalid-phase")r.phase="active";
     else throw Error("Unknown damage");
     store.put(r);
    };
   }
   tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(tx.error);};
  };
 }),{playerId,kind});
}
async function authorityTab(context,playerId,appBuild=build,origin=legacy){
 const t=await page(context,origin);await install(t,playerId,appBuild);
 await t.evaluate(async()=>{await testAuthority.connect();testAuthority.gate=await testAuthority.open();});return t;
}
async function main(){
 const profile=await mkdtemp(join(tmpdir(),"torn-authority-"));let context;
 const start=async()=>{context=await chromium.launchPersistentContext(profile,chrome);await route(context);};
 try{
  await start();
  const old=await page(context,legacy,"/old");await seed(old);
  const a=await page(context,legacy),b=await page(context,legacy),d=await page(context,destination);
  for(const tab of [a,b,d])await install(tab);
  const versionSession=await context.newCDPSession(a);
  try{console.log("Browser "+(await versionSession.send("Browser.getVersion")).product);}
  finally{await versionSession.detach();}
  // Read-only startup cannot initialize a missing database.
  await assert.rejects(()=>a.evaluate(()=>testAuthority.open()),/AbortError|abort/i);
  assert.equal(await a.evaluate(async()=> (await indexedDB.databases()).some(x=>x.name===testAuthority.g.DB_NAME)),false);
  await a.evaluate(()=>testAuthority.connect());await b.evaluate(()=>testAuthority.connect());
  await a.evaluate(async()=>{testAuthority.gate=await testAuthority.open();});
  await gate(a,"uninitialized",same);
  // Abort a genuine readwrite transaction after the first successful add.
  // This is controlled interruption, not disk exhaustion or process crash.
  await a.evaluate(()=>testAuthority.preview());
  await assert.rejects(()=>a.evaluate(async()=>{
   const add=IDBObjectStore.prototype.add;
   IDBObjectStore.prototype.add=function(value,...args){
    const req=add.call(this,value,...args);
    if(value.playerId==="123")req.addEventListener("success",()=>this.transaction.abort(),{once:true});
    return req;
   };
   try{return await testAuthority.commit();}finally{IDBObjectStore.prototype.add=add;}
  }),/Abort|abort|inactive/i);
  assert.deepEqual(await rows(a),[]);await gate(a,"uninitialized",same);
  // Separate pages, reviewed absence, concurrent commit on the same database.
  const [ar,br]=await Promise.all([a.evaluate(()=>testAuthority.preview()),b.evaluate(()=>testAuthority.preview())]);
  assert.equal(ar.sourceDigest,br.sourceDigest);
  const results=await Promise.all([a.evaluate(()=>testAuthority.commit()),b.evaluate(()=>testAuthority.commit())]);
  assert.deepEqual(results.map(v=>v.status).sort(),["committed","stale"]);
  const copied=await a.evaluate(()=>testAuthority.read()),durable=await rows(a);
  assert.equal(durable.length,2);assert.equal(durable.find(v=>v.playerId==="migration:123").phase,"reviewed-copy");
  await gate(a,"reviewed-copy",same);
  // Independent builds are synthetic host identities, not historical bundles.
  const compatible=await authorityTab(context,id),otherBuild="b".repeat(40);
  const incompatible=await authorityTab(context,id,otherBuild);
  await gate(compatible,"reviewed-copy",same);await gate(incompatible,"build-mismatch",same);
  assert.equal((await incompatible.evaluate(()=>testAuthority.inspect())).build,otherBuild);
  await compatible.evaluate(v=>testAuthority.setBuild(v),otherBuild);
  await gate(compatible,"authority-unresolved",same);
  await compatible.evaluate(v=>testAuthority.setBuild(v),build);
  await gate(compatible,"authority-unresolved",same);
  await gate(a,"reviewed-copy",same);assert.deepEqual(await rows(a),durable);
  await compatible.close();await incompatible.close();
  // Browser-enforced quota: an otherwise valid migration competes with a
  // deliberately reduced origin quota. No exception or abort is simulated.
  const qid="124";await seed(old,qid);const q=await authorityTab(context,qid);
  await q.evaluate(()=>testAuthority.preview());
  const devtools=await context.newCDPSession(q);
  try{
   await devtools.send("Storage.overrideQuotaForOrigin",{origin:legacy,quotaSize:4096});
   const usage=await devtools.send("Storage.getUsageAndQuota",{origin:legacy});
   assert.equal(usage.overrideActive,true);assert.equal(usage.quota,4096);
   // Chromium can cache its quota decision for 30 seconds.
   await new Promise(resolve=>setTimeout(resolve,31000));
   const quota=await q.evaluate(async()=>{
    try{await testAuthority.commit();return {name:"committed"};}
    catch(e){return {name:e.name,message:e.message};}
   });
   assert.equal(quota.name,"QuotaExceededError",JSON.stringify(quota));
   assert.deepEqual(await rows(a),durable);
   await gate(q,"uninitialized",same);
  }finally{
   try{await devtools.send("Storage.overrideQuotaForOrigin",{origin:legacy});}
   finally{await devtools.detach();}
  }
  // Central read-only gate refuses mutation even when given a valid review.
  await assert.rejects(()=>a.evaluate(async()=>{
   const c=await testAuthority.g.open({reviewOnly:true});
   try{const r=await testAuthority.g.reviewLegacy(localStorage,"123",testAuthority.guard);return await c.initialize(localStorage,"123",r,true,testAuthority.guard);}
   finally{c.close();}
  }),/read-only/);
  assert.deepEqual(await rows(a),durable);
  // Transfer only synthetic encrypted V4 text through the harness. The separate
  // origin must have its own IDB, empty localStorage and explicit idle restore.
  await d.evaluate(()=>testAuthority.connect());
  assert.deepEqual(await rows(d),[]);
  assert.equal(await d.evaluate(()=>localStorage.length),0);
  const raw=await a.evaluate(()=>testAuthority.export());
  assert.equal(JSON.parse(raw).version,4);assert.ok(!raw.includes("manifestRaw"));
  assert.equal((await d.evaluate(raw=>testAuthority.import(raw),raw)).status,"committed");
  assert.deepEqual(await d.evaluate(()=>testAuthority.read()),copied);
  await d.evaluate(async()=>{testAuthority.gate=await testAuthority.open();});
  await gate(d,"cross-origin-transfer-unverified",separate);
  // Freeze an old execution context, then resume the SAME document. Legacy
  // code has no new gate; it can still change its own origin's source.
  const session=await context.newCDPSession(old);
  await session.send("Page.setWebLifecycleState",{state:"frozen"});
  await gate(a,"reviewed-copy",same);
  await session.send("Page.setWebLifecycleState",{state:"active"});
  await legacyChange(old,"old-client-write");
  await a.waitForFunction(id=>localStorage.getItem("torn-city-guide:v1:profile:"+id+":notes:gym")==="old-client-write",id);
  await gate(a,"legacy-diverged",same);
  assert.deepEqual(await rows(a),durable);
  assert.deepEqual(await d.evaluate(()=>testAuthority.read()),copied);
  assert.equal(await d.evaluate(()=>localStorage.length),0);
  await gate(d,"cross-origin-transfer-unverified",separate);
  // Exact host context change is sticky even when visibility/epoch recover.
  await d.evaluate(()=>testAuthority.hide());await gate(d,"authority-unresolved",separate);
  await d.evaluate(()=>testAuthority.show());await gate(d,"authority-unresolved",separate);
  await a.evaluate(()=>testAuthority.rotate());await gate(a,"authority-unresolved",same);
  // Construct each damaged pair from a separately valid committed synthetic
  // account. Inspection must remain HOLD without altering any durable rows.
  const cases=[
   ["125","missing-receipt","unreceipted-account"],
   ["126","missing-account","missing-account"],
   ["127","malformed","authority-unresolved"],
   ["128","foreign-owner","authority-unresolved"],
   ["129","incompatible-schema","authority-unresolved"],
   ["130","invalid-phase","authority-unresolved"]
  ];
  for(const [playerId,kind,status] of cases){
   await seed(old,playerId);const t=await authorityTab(context,playerId);
   await t.evaluate(()=>testAuthority.preview());
   assert.equal((await t.evaluate(()=>testAuthority.commit())).status,"committed");
   await gate(t,"reviewed-copy",same);await damage(t,playerId,kind);
   const damaged=await rows(t);await gate(t,status,same);assert.deepEqual(await rows(t),damaged);
   if(kind!=="missing-receipt")await assert.rejects(()=>t.evaluate(()=>testAuthority.preview()),/receipt|recovery/i);
   assert.deepEqual(await rows(t),damaged);await t.close();
  }
  const allDurable=await rows(a);
  assert.deepEqual(allDurable.filter(v=>v.playerId===id||v.playerId==="migration:"+id),durable);
  assert.equal(allDurable.some(v=>v.playerId===qid||v.playerId==="migration:"+qid),false);
  // Restart browser process with disposable persistent profile; no in-memory
  // approvals survive. Reopen both origins independently and verify records.
  await context.close();context=null;await start();
  const after=await page(context,legacy),target=await page(context,destination);
  for(const tab of [after,target]){
   await install(tab);await tab.evaluate(async()=>{await testAuthority.connect();testAuthority.gate=await testAuthority.open();});
  }
  await gate(after,"legacy-diverged",same);await gate(target,"cross-origin-transfer-unverified",separate);
  assert.deepEqual(await rows(after),allDurable);assert.deepEqual(await target.evaluate(()=>testAuthority.read()),copied);
  const qr=await authorityTab(context,qid);await gate(qr,"uninitialized",same);await qr.close();
  for(const [playerId,,status] of cases){
   const t=await authorityTab(context,playerId);await gate(t,status,same);
   assert.deepEqual(await rows(t),allDurable);await t.close();
  }
  // The mismatched build still recognizes the durable receipt after restart.
  const mismatch=await authorityTab(context,id,"b".repeat(40));
  await gate(mismatch,"build-mismatch",same);await mismatch.close();
  const samePeer=await authorityTab(context,id),crossPeer=await authorityTab(context,id,build,destination);
  await gate(samePeer,"legacy-diverged",same);await gate(crossPeer,"cross-origin-transfer-unverified",separate);
  const targetDurable=await rows(target);
  // Each origin has two independent simultaneous v2 open requests. A raw
  // blocking connection guarantees both are queued while existing app
  // connections receive a real versionchange event. No schema data is edited.
  async function raceUpgrade(first,second){
   await first.evaluate(()=>new Promise((resolve,reject)=>{
    const req=indexedDB.open(testAuthority.g.DB_NAME,testAuthority.g.VERSION);
    req.onerror=()=>reject(req.error);req.onsuccess=()=>{
     window.blocker=req.result;window.blocker.onversionchange=()=>{};resolve();
    };
   }));
   const begin=tab=>tab.evaluate(()=>{
    window.upgradeResult=new Promise((resolve,reject)=>{
     const req=indexedDB.open(testAuthority.g.DB_NAME,testAuthority.g.VERSION+1);let upgraded=false;
     req.onblocked=()=>{window.upgradeBlocked=true;};
     req.onupgradeneeded=()=>{upgraded=true;};
     req.onerror=()=>reject(req.error);req.onsuccess=()=>{const v=req.result.version;req.result.close();resolve({upgraded,version:v});};
    });
   });
   await begin(first);
   await first.waitForFunction(()=>window.upgradeBlocked===true);
   await begin(second);
   await first.evaluate(()=>window.blocker.close());
   const out=await Promise.all([first.evaluate(()=>window.upgradeResult),second.evaluate(()=>window.upgradeResult)]);
   assert.deepEqual(out.map(x=>x.version),[2,2]);assert.equal(out.filter(x=>x.upgraded).length,1);
  }
  await Promise.all([raceUpgrade(after,samePeer),raceUpgrade(target,crossPeer)]);
  for(const [tab,isolation] of [[after,same],[samePeer,same],[target,separate],[crossPeer,separate]]){
   await gate(tab,"authority-unresolved",isolation);
   await assert.rejects(()=>tab.evaluate(()=>testAuthority.read()),/closed/i);
   await assert.rejects(()=>tab.evaluate(()=>testAuthority.open()),/VersionError|version/i);
  }
  async function currentRows(tab){
   return tab.evaluate(()=>new Promise((resolve,reject)=>{
    const req=indexedDB.open(testAuthority.g.DB_NAME);
    req.onerror=()=>reject(req.error);req.onsuccess=()=>{
     const db=req.result,tx=db.transaction("accounts","readonly"),all=tx.objectStore("accounts").getAll();
     tx.oncomplete=()=>{db.close();resolve({version:db.version,rows:all.result});};
     tx.onabort=()=>{db.close();reject(tx.error);};
    };
   }));
  }
  assert.deepEqual(await currentRows(after),{version:2,rows:allDurable});
  assert.deepEqual(await currentRows(target),{version:2,rows:targetDurable});
  await context.close();context=null;await start();
  const older=await page(context,legacy),olderTarget=await page(context,destination);
  for(const tab of [older,olderTarget]){
   await install(tab);await assert.rejects(()=>tab.evaluate(()=>testAuthority.open()),/VersionError|version/i);
   await assert.rejects(()=>tab.evaluate(()=>testAuthority.connect()),/VersionError|version/i);
  }
  assert.deepEqual(await currentRows(older),{version:2,rows:allDurable});
  assert.deepEqual(await currentRows(olderTarget),{version:2,rows:targetDurable});
  console.log("PASS native authority builds, concurrent versionchange on both origins, restart, contention, controlled abort, quota rollback, damaged receipts and encrypted separation");
 }finally{try{await context?.close();}finally{await rm(profile,{recursive:true,force:true});}}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
