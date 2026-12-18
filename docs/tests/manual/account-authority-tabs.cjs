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
async function install(tab){
 await tab.evaluate(({id,build,legacy,secret})=>{
  const a=tornAccountStorage,r=tornAccountRevisions,l=tornCalendarLineage,g=tornAccountTransactionStore;
  let epoch="e1",visible=true;
  const guard=()=>true,readContext=()=>({playerId:id,build,origin:location.origin,epoch,visible});
  const cfg={store:localStorage,readContext,guard,legacyOrigin:legacy,build};
  window.testAuthority={g,guard,open:()=>g.openAuthorityReview(cfg),
   async connect(){this.db=await g.open();this.m=this.db.migrationReviews(localStorage,build,guard);},
   async read(){return (await this.db.read(id,guard)).record;},
   async preview(){this.review=await this.m.preview(id);return this.review.receipt;},
   async commit(){return this.m.commit(this.review,true);},
   rotate(){epoch="e2";},hide(){visible=false;},show(){visible=true;},
   async export(){const v=await this.read();const reviewed=await this.db.readPortableBackup(id,v,guard);return tornAccountBackup.createTransactionalCodec().encrypt(id,reviewed.record,secret);},
   async import(raw){const restore=this.db.portableRestoration(localStorage,guard);const v=await restore.preview(id,raw,secret);return restore.commit(v,true);},
   async inspect(){return this.gate.inspect();},async hold(){try{await this.gate.requireOperational();return false;}catch(e){return /authority HOLD/.test(e.message);}},
   async rawRows(){return new Promise((resolve,reject)=>{
    const req=indexedDB.open(g.DB_NAME,g.VERSION);req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{const db=req.result,tx=db.transaction("accounts","readonly"),all=tx.objectStore("accounts").getAll();tx.oncomplete=()=>{db.close();resolve(all.result);};tx.onabort=()=>{db.close();reject(tx.error);};};
   });},
  };
 },synthetic);
}
async function seed(old){
 await old.evaluate(id=>{
  const p="torn-city-guide:";
  localStorage.setItem(p+"activity-events:"+id,"[]");localStorage.setItem(p+"activity-spend-ledger:"+id,"[]");
  localStorage.setItem(p+"v1:profile:"+id+":notes:gym","original");
  return (async()=>{
   const snap=tornAccountStorage.snapshot(localStorage,id),manifest=await tornAccountRevisions.observe(tornAccountRevisions.empty(id),snap,id);
   localStorage.setItem(tornAccountRevisions.key(id),JSON.stringify(manifest));
   localStorage.setItem(p+"calendar-lineage:v1:"+id,JSON.stringify(await tornCalendarLineage.initialize({...snap,manifest},id)));
  })();
 },id);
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
async function main(){
 const profile=await mkdtemp(join(tmpdir(),"torn-authority-"));let context;
 const start=async()=>{context=await chromium.launchPersistentContext(profile,chrome);await route(context);};
 try{
  await start();
  const old=await page(context,legacy,"/old");await seed(old);
  const a=await page(context,legacy),b=await page(context,legacy),d=await page(context,destination);
  for(const tab of [a,b,d])await install(tab);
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
  // Restart browser process with disposable persistent profile; no in-memory
  // approvals survive. Reopen both origins independently and verify records.
  await context.close();context=null;await start();
  const after=await page(context,legacy),target=await page(context,destination);
  for(const tab of [after,target]){
   await install(tab);await tab.evaluate(async()=>{await testAuthority.connect();testAuthority.gate=await testAuthority.open();});
  }
  await gate(after,"legacy-diverged",same);await gate(target,"cross-origin-transfer-unverified",separate);
  assert.deepEqual(await rows(after),durable);assert.deepEqual(await target.evaluate(()=>testAuthority.read()),copied);
  // Opening a newer database version closes existing review connections.
  // A later startup with the old schema must refuse, never downgrade.
  await after.evaluate(async()=>{
   const req=indexedDB.open(testAuthority.g.DB_NAME,testAuthority.g.VERSION+1);
   await new Promise((resolve,reject)=>{
    req.onblocked=()=>reject(Error("Version-change closure failed"));
    req.onerror=()=>reject(req.error);req.onsuccess=()=>{req.result.close();resolve();};
   });
  });
  await gate(after,"authority-unresolved",same);
  await assert.rejects(()=>after.evaluate(()=>testAuthority.open()),/VersionError|version/i);
  console.log("PASS native authority receipt contention, abort, read-only startup, suspended legacy divergence, encrypted origin separation and restart");
 }finally{try{await context?.close();}finally{await rm(profile,{recursive:true,force:true});}}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
