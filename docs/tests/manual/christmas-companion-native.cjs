"use strict";
// Synthetic active Torn render, no connection to Torn or user data.
// Run: node docs/tests/manual/christmas-companion-native.cjs [Chrome executable]
const assert=require("node:assert/strict"),{readFileSync}=require("node:fs"),{resolve}=require("node:path"),{chromium}=require("playwright-core");
const source=readFileSync(resolve(__dirname,"../../torn-companion.user.js"),"utf8"),M=require("../../christmas-map.js");
const url="https://www.torn.com/christmas_town.php",mapId="0123456789abcdef01234567",other="fedcba9876543210fedcba98";
const fixture='<html><head><link rel="icon" href="data:,"></head><body><input id="synthetic-owner" type="hidden" value=\'{"playername":"Synthetic","id":900001}\'><div id="ct-wrap"><div><span class="position___fixture">-8,4</span></div><div id="user-map" style="position:relative;width:330px;height:330px;overflow:hidden"><div class="ct-user" style="position:absolute;left:400px;top:280px;width:8px;height:14px;transform:translate(-240px, -120px)"><div class="you" style="width:8px;height:14px"></div></div></div></div><div class="rowActiveMapJoined___fixture" data-id="'+mapId+'"><div class="mapNameBox___fixture">Synthetic Map</div></div></body></html>';
async function main(){
 const browser=await chromium.launch(process.argv[2]?{executablePath:process.argv[2]}:{channel:"chrome"}),ctx=await browser.newContext({viewport:{width:1900,height:1034},serviceWorkers:"block",acceptDownloads:true});
 const unexpected=[],errors=[];
 try{
  await ctx.route("**/*",async r=>{if(r.request().url()===url)return r.fulfill({status:200,contentType:"text/html",body:fixture});unexpected.push(r.request().url().split("?")[0]);return r.abort();});
  await ctx.addInitScript(()=>{const store=new Map();window.__writes=[];window.GM_getValue=(k,f)=>store.get(k)??f;window.GM_setValue=(k,v)=>{window.__writes.push(k);store.set(k,v);};window.GM_addValueChangeListener=()=>{};});
  const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.message));await page.goto(url);await page.addScriptTag({content:source});
  await page.bringToFront();
  const panel=page.locator("#torn-guide-ct-recorder"),status=panel.locator("[data-tg-ct-status]"),toggle=panel.locator("[data-tg-ct-toggle]"),list=panel.locator("[data-tg-ct-archive]"),mark=panel.locator("[data-tg-ct-mark]"),save=panel.locator("[data-tg-ct-save]"),resume=panel.locator("[data-tg-ct-resume]");
  const waitText=async re=>status.filter({hasText:re}).waitFor({timeout:5000});
  const move=async(x,y)=>page.evaluate(([x,y])=>{document.querySelector('[class*="position___"]').textContent=x+","+y;document.querySelector(".ct-user").style.transform="translate("+(x*30)+"px, "+(-y*30)+"px)";},[x,y]);
  const switchMap=async(id,name,x,y)=>page.evaluate(({id,name,x,y})=>{document.querySelector('[class*="rowActiveMapJoined___"]').setAttribute("data-id",id);document.querySelector('[class*="mapNameBox___"]').textContent=name;document.querySelector('[class*="position___"]').textContent=x+","+y;document.querySelector(".ct-user").style.transform="translate("+(x*30)+"px, "+(-y*30)+"px)";document.querySelector(".ct-user").style.left="160px";document.querySelector(".ct-user").style.top="140px";}, {id,name,x,y});
  assert.ok(await panel.isVisible());assert.equal(await toggle.innerText(),"Start recording");
  assert.equal(await save.isDisabled(),true);assert.equal(await list.locator("option").count(),0);
  await toggle.click();await waitText(/Synthetic Map · -8,4 · 1 observed positions/);
  await panel.locator("[data-tg-ct-label]").fill("Cave entrance");await mark.click();await waitText(/Waypoint marked at -8,4/);
  await move(-7,4);await waitText(/2 observed positions/);
  // Simulate the browser's focus/visibility boundary without opening another live site.
  await page.evaluate(()=>{Object.defineProperty(document,"hasFocus",{configurable:true,value:()=>false});window.dispatchEvent(new Event("blur"));});
  await move(-6,4);await waitText(/paused/);await page.waitForTimeout(500);assert.match(await list.locator("option:checked").innerText(),/2 observed/);
  await page.evaluate(()=>{delete document.hasFocus;window.dispatchEvent(new Event("focus"));});await waitText(/3 observed positions/);
  await page.evaluate(()=>{document.querySelector('[class*="position___"]').textContent="-5,4";});await waitText(/Waiting for a verified map/);
  assert.match(await list.locator("option:checked").innerText(),/3 observed/);
  await switchMap(other,"Other synthetic map",0,0);await waitText(/Other synthetic map · 0,0 · 1 observed positions/);
  assert.equal(await list.locator("option").count(),2);
  await list.selectOption(mapId);
  const downloadPromise=page.waitForEvent("download");await save.click();const download=await downloadPromise;
  const packet=JSON.parse(readFileSync(await download.path(),"utf8"));assert.equal(download.suggestedFilename(),"torn-ct-"+mapId+".json");
  assert.deepEqual(packet.visited,[[-8,4],[-7,4],[-6,4]]);assert.deepEqual(packet.lastPosition,[-6,4]);assert.deepEqual(packet.waypoints,[{name:"Cave entrance",x:-8,y:4}]);
  assert.ok(!JSON.stringify(packet).includes("900001"));assert.equal(M.stageCompanion(packet),false);assert.ok(M.confirmCapture());assert.equal((M.render().match(/ct-map-visited"/g)||[]).length,3);
  await toggle.click();assert.equal(await toggle.innerText(),"Start recording");
  await resume.setInputFiles({name:"checkpoint.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(packet))});await waitText(/Checkpoint resumed/);
  assert.match(await list.locator("option:checked").innerText(),/3 observed \/ 1 waypoints/);
  // Owner reset, even when stopped: old session checkpoints may not be saved by another owner.
  await page.evaluate(()=>{document.querySelector("#synthetic-owner").value='{"playername":"Synthetic two","id":900002}';window.dispatchEvent(new Event("focus"));});
  await waitText(/Account changed/);assert.equal(await list.locator("option").count(),0);assert.equal(await save.isDisabled(),true);
  await toggle.click();await waitText(/Other synthetic map · 0,0 · 1 observed positions/);
  assert.equal(await list.locator("option").count(),1);
  await toggle.click();
  assert.deepEqual(await page.evaluate(()=>window.__writes),[],"Christmas checkpoint module must never introduce GM storage writes");
  assert.deepEqual(unexpected,[],"No additional network requests");
  assert.deepEqual(errors,[],"No browser script errors");
  console.log("PASS: synthetic Companion native capture, opt-in, foreground pause, verified coordinates, map isolation, local checkpoint download/resume, Guide parser and account reset; no network or GM writes.");
 }finally{await ctx.close();await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
