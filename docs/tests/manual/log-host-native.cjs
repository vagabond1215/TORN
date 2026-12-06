"use strict";
// Run from a checkout: node docs/tests/manual/log-host-native.cjs
// Requires installed Chrome and playwright-core; no production server or API.
const assert=require("node:assert/strict"),{randomUUID}=require("node:crypto");
const {createServer}=require("node:http"),{readFile,mkdtemp,rm}=require("node:fs/promises");
const {join}=require("node:path"),{tmpdir}=require("node:os");
const {chromium}=require("playwright-core");
const base=join(__dirname,"../.."),manifest=require("../log-host-manifest.json");
const files=new Set(["tests/log-host.browser.html","tests/log-host-fixture-api.js","tests/log-host.browser.js",manifest.legacy,...manifest.orderedDependencies]);
const server=createServer(async(req,res)=>{
 try{
  const name=new URL(req.url,"http://localhost").pathname.slice(1);
  if(!files.has(name)){res.writeHead(404).end();return;}
  res.writeHead(200,{"Content-Type":name.endsWith(".html")?"text/html":"text/javascript","Cache-Control":"no-store"}).end(await readFile(join(base,name)));
 }catch{res.writeHead(500).end();}
});
const call=(page,name,...args)=>page.evaluate(([name,args])=>logHostFixture[name](...args),[name,args]);
const action=(p,n,c)=>call(p,"action",n,c);
const pass="synthetic-recovery-only-2026";
const wait=async(p,fn)=>p.waitForFunction(fn,{},{timeout:10000});
async function main(){
 let browser,context,dir,a,b;const errors=[];
 try{
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  dir=await mkdtemp(join(tmpdir(),"torn-log-host-"));
  browser=await chromium.launch({channel:"chrome",headless:true});
  context=await browser.newContext({acceptDownloads:true});
  // Reject all off-origin requests; fixture must never contact Torn.
  const origin="http://127.0.0.1:"+server.address().port;
  await context.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
  a=await context.newPage();b=await context.newPage();
  for(const p of [a,b])p.on("pageerror",e=>errors.push(e.message));
  const url=origin+"/tests/log-host.browser.html?run="+randomUUID();
  await Promise.all([a.goto(url),b.goto(url)]);
  for(const p of [a,b]){
   await wait(p,()=>!!window.logHostFixture);
   assert.equal(await p.evaluate(()=>document.visibilityState),"visible","Native probe needs two visible documents");
   assert.equal(await p.locator("[data-log-api-toggle]").isDisabled(),true);
   assert.equal(await p.locator("[data-log-api-clear]").isDisabled(),true);
  }
  assert.equal((await call(a,"tick")).status,"idle");
  assert.equal((await call(a,"stats")).calls.length,0);
  assert.equal((await action(a,"acquire")).status,"verification-required");
  assert.equal((await call(a,"verify")).status,"verified");
  assert.equal((await call(b,"verify")).status,"verified");
  assert.equal((await action(a,"acquire")).status,"acquired");
  assert.equal((await action(b,"acquire")).status,"occupied");
  assert.equal((await action(a,"select")).status,"selected");
  assert.equal((await call(a,"tick")).status,"idle");
  assert.equal((await call(a,"metadata")).api.count,0);
  assert.equal((await call(a,"seedCompanion")).status,"committed");
  assert.equal((await action(a,"inspectStart")).status,"ready");
  assert.equal((await action(a,"confirm")).status,"ready");
  assert.equal((await call(a,"tick")).status,"saved");
  let meta=await call(a,"metadata");assert.equal(meta.api.count,1);assert.equal(meta.companion.count,1);
  await action(a,"inspectLoad");assert.equal((await action(a,"confirm")).status,"loaded");
  assert.equal(await a.locator("[data-owned-rows] tr").count(),2);
  await a.locator("[data-owned-source]").selectOption("companion");
  assert.equal(await a.locator("[data-owned-rows] tr").count(),1);
  await action(a,"inspectExport");
  await a.locator("[data-owned-password]").fill(pass);await a.locator("[data-owned-repeat]").fill(pass);
  const downloadEvent=a.waitForEvent("download",{timeout:20000});
  await a.locator('[data-owned-action="confirm"]').click();
  const download=await downloadEvent,savedPath=join(dir,"synthetic-host.tornlog");await download.saveAs(savedPath);
  await wait(a,()=>logHostFixture.deliveries()===1&&!logHostFixture.state().busy);
  const saved=await readFile(savedPath,"utf8");
  const decoded=await call(a,"decodeSaved",saved,pass);assert.equal(decoded.count,2);assert.equal(decoded.evictionAllowed,false);
  assert.deepEqual(decoded.review,meta);
  const exact=await call(a,"exactRows");
  assert.deepEqual(decoded.chunks.filter(c=>c.source==="api-log").flatMap(c=>c.records),exact.api);
  assert.deepEqual(decoded.chunks.filter(c=>c.source==="companion-log").flatMap(c=>c.records),exact.companion);
  await assert.rejects(()=>call(a,"decodeSaved",saved,"wrong-synthetic-passphrase"));
  await call(a,"clearCiphertext");
  assert.equal(await a.locator("[data-owned-password]").inputValue(),"");
  assert.deepEqual(await call(a,"metadata"),meta);
  // Remount on the same route retains ownership but removes old credentials.
  assert.equal((await action(a,"inspectExport")).status,"ready");await a.locator("[data-owned-password]").fill(pass);
  await call(a,"route","log");assert.equal(await a.locator("[data-owned-password]").inputValue(),"");
  assert.equal((await call(a,"state")).ownership,"owned");await action(a,"cancelReview");
  // Hold network, leave route; successor cannot acquire until drain completes.
  await call(a,"hold");
  await a.evaluate(()=>{window.pendingHostTick=logHostFixture.tick();});
  await wait(a,()=>logHostFixture.held());
  await call(a,"route","crime");assert.equal(await a.locator("[data-owned-status]").count(),0);
  assert.equal((await action(b,"acquire")).status,"occupied");
  await call(a,"resume");assert.equal((await a.evaluate(()=>window.pendingHostTick)).status,"cancelled");
  await wait(a,()=>logHostFixture.state().ownership==="idle");
  assert.equal((await action(b,"acquire")).status,"acquired");
  assert.equal((await action(b,"select")).status,"selected");
  assert.equal((await call(b,"tick")).status,"idle");assert.equal((await call(b,"metadata")).api.count,1);
  await action(b,"inspectStart");await action(b,"confirm");
  assert.equal((await call(b,"tick")).status,"saved");assert.equal((await call(b,"metadata")).api.count,2);
  // Simulated pagehide/pageshow callback boundary; actual BFCache separate.
  await call(b,"pageHide");await wait(b,()=>logHostFixture.state().ownership==="idle");await call(b,"pageShow");
  assert.equal(await b.locator("[data-owned-status]").count(),1);
  assert.equal((await call(b,"state")).active,false);
  assert.equal((await action(b,"acquire")).status,"acquired");await action(b,"select");
  await action(b,"inspectPurge");await action(b,"cancelReview");assert.equal((await call(b,"metadata")).api.count,2);
  await action(b,"inspectPurge");assert.equal((await action(b,"confirm")).status,"purged");
  meta=await call(b,"metadata");assert.equal(meta.api.count,0);assert.equal(meta.api.consent,false);assert.equal(meta.companion.count,1);
  await call(b,"release");await b.reload();await wait(b,()=>!!window.logHostFixture);
  assert.equal((await call(b,"state")).ownership,"idle");assert.equal((await call(b,"tick")).status,"idle");
  assert.equal((await call(b,"stats")).calls.length,0);assert.equal((await call(b,"metadata")).companion.count,1);
  assert.equal((await call(a,"stats")).cancels,0);assert.equal((await call(b,"stats")).cancels,0);
  assert.deepEqual(errors,[]);
  console.log("PASS: native synthetic host, two documents, actual Web Locks/IndexedDB/Web Crypto, DOM, encrypted download, route drain, reviewed purge and reload. Simulated pagehide/pageshow only; no authenticated API or full Guide acceptance.");
 }finally{
  for(const p of [a,b])if(p&&!p.isClosed())await p.evaluate(()=>window.logHostFixture?.cleanup()).catch(()=>{});
  await context?.close();await browser?.close();
  if(dir)await rm(dir,{recursive:true,force:true});
  if(server.listening)await new Promise(r=>server.close(r));
 }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
