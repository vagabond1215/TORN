"use strict";
// Native Guide integration acceptance. Synthetic identities/storage, loopback routing, no external requests.
// Run: node docs/tests/manual/christmas-dashboard-native.cjs [optional Chromium/Chrome executable]
const assert=require("node:assert/strict");
const {resolve,sep,extname}=require("node:path");
const {chromium}=require("playwright-core");
const root=resolve(__dirname,"../.."),origin="http://127.0.0.1:17891",now=Date.UTC(2026,11,21,17);
const mapId="5be8379b241ebe455993a48e",owner=808001,other=808002;
const ws=id=>"torn-guide:workspace:v1:events:"+id;
const fixture={tab:"christmas",eventPages:{christmas:"daily"},christmas2026:{prep:{maps:true},start:"",end:"",days:{"2026-12-20":{tasks:{santa:true},games:{wreath:true},coupons:4,gifts:6,chests:1,runs:1,lastRun:null},"2026-12-21":{tasks:{present:true},games:{ginger:true},coupons:1,gifts:2,chests:1,runs:0,lastRun:null}},balances:{coupons:7,bucks:12,bronze:0,silver:2,gold:0},globes:{Tree:true},speed:{},spawn:{Word:true},redeemed:false}};
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".ico":"image/x-icon"};
async function main(){
 const browser=await chromium.launch(process.argv[2]?{executablePath:process.argv[2]}:{channel:"chrome"});
 const ctx=await browser.newContext({viewport:{width:1900,height:1034},serviceWorkers:"block"});
 const outbound=[],errors=[];
 try{
  await ctx.route("**/*",async route=>{
   const u=new URL(route.request().url());if(u.origin!==origin){outbound.push(u.hostname);return route.abort();}
   let f;try{f=resolve(root,"."+decodeURIComponent(u.pathname==="/"?"/index.html":u.pathname));}catch{return route.abort();}
   if(!f.startsWith(root+sep))return route.abort();
   await route.fulfill({path:f,contentType:mime[extname(f)]}).catch(()=>route.fulfill({status:404}));
  });
  fixture.christmas2026.speed.Skis=true;
  await ctx.addInitScript(({key,fixture})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(fixture));},{key:ws(owner),fixture});
  const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.message));
  await page.clock.install({time:now});
  const map=()=>page.locator("[data-ct-viewport]");
  const selectOwner=async id=>{
   await page.evaluate(id=>{
    tornGuideApi.state.identity={id,name:"Synthetic "+id};tornGuideApi.isConnected=()=>false;
    tornEventsGuide.openEvent("christmas","daily");tornEventsGuide.routeChanged("events");renderTopic("events");
   },id);
   await page.getByRole("tab",{name:"Dashboard",exact:true}).waitFor();
   assert.equal(await page.getByRole("tab",{name:"Dashboard",exact:true}).getAttribute("aria-selected"),"true");
  };
  const committed=async id=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).christmas2026,ws(id));
  const checkbox=id=>page.locator('[data-event-group="games"][data-event-id="'+id+'"]');
  const clickAction=id=>page.locator('[data-ct-action="'+id+'"]').click();
  const center=()=>page.locator("[data-ct-center]").innerText();
  const load=async()=>{await page.goto(origin+"/#events");await page.waitForFunction(()=>typeof tornEventsGuide!=="undefined"&&typeof renderTopic==="function");await selectOwner(owner);};
  await load();
  const seeded=await committed(owner);
  assert.deepEqual(seeded,fixture.christmas2026);
  assert.equal(await page.locator("[data-event-day]").inputValue(),"2026-12-21");
  assert.equal(await checkbox("ginger").isChecked(),true);
  const geometry=await page.locator(".ct-dashboard-layout").evaluate(el=>{
   const layout=el.getBoundingClientRect(),m=el.querySelector(".ct-map-viewport").getBoundingClientRect(),c=el.querySelector(".ct-dashboard-checklist").getBoundingClientRect();return {width:layout.width,mapWidth:m.width,mapHeight:m.height,checklistWidth:c.width,mapRight:m.right,checklistLeft:c.left,overflow:el.scrollWidth-el.clientWidth};
  });
  assert.ok(geometry.mapWidth>geometry.checklistWidth&&geometry.mapRight<=geometry.checklistLeft&&geometry.overflow<=2,JSON.stringify(geometry));
  assert.ok(Math.abs(geometry.mapWidth/geometry.mapHeight-4/3)<.03,JSON.stringify(geometry));
  console.log("Desktop geometry",JSON.stringify(geometry));
  await page.locator('[data-ct-focus="ginger"]').click();assert.equal(await center(),"Center 68,28");
  await page.locator("[data-ct-coordinate]").fill("77,48");await clickAction("coordinate");assert.equal(await center(),"Center 77,48");
  await map().focus();await map().press("ArrowRight");assert.notEqual(await center(),"Center 77,48");
  const beforeZoom=await map().evaluate(e=>e.style.getPropertyValue("--ct-grid-x"));await clickAction("zoom-in");assert.notEqual(await map().evaluate(e=>e.style.getPropertyValue("--ct-grid-x")),beforeZoom);
  const box=await map().boundingBox(),beforeDrag=await center();await page.mouse.move(box.x+20,box.y+20);await page.mouse.down();await page.mouse.move(box.x+80,box.y+60,{steps:4});await page.mouse.up();assert.notEqual(await center(),beforeDrag);
  await map().focus();const beforeWheel=await map().evaluate(e=>e.style.getPropertyValue("--ct-grid-x"));await page.mouse.move(box.x+20,box.y+20);await page.mouse.wheel(0,-120);await page.waitForFunction(before=>document.querySelector("[data-ct-viewport]").style.getPropertyValue("--ct-grid-x")!==before,beforeWheel);
  const scale=()=>map().evaluate(e=>parseFloat(e.style.getPropertyValue("--ct-grid-x")));
  const zoom=await scale();
  await map().press("=");assert.ok(await scale()>zoom);
  await map().press("-");assert.ok(Math.abs(await scale()-zoom)<.001);
  await clickAction("expand");assert.equal(await page.locator(".ct-map-panel.is-expanded").count(),1);
  const expanded=await map().boundingBox();
  console.log("Expanded map",JSON.stringify(expanded));
  assert.ok(expanded.width>geometry.mapWidth&&Math.abs(expanded.width/expanded.height-4/3)<.03);
  await clickAction("expand");assert.equal((await map().boundingBox()).width,geometry.mapWidth);
  await page.locator("[data-ct-locate]").selectOption("wreath");assert.equal(await center(),"Center 97,6");
  await page.locator("[data-ct-coordinate]").fill("bad");
  await clickAction("coordinate");assert.equal(await center(),"Center 97,6");
  // Synthetic capture, including duplicate, with no original image data or location published.
  const checkpoint={schemaVersion:1,mapId,objects:[{x:72,y:41},{x:72,y:41},{x:71,y:31}],captures:[{avatar:[71,31]}]};
  const input=()=>page.locator("[data-ct-import]");
  await input().setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(checkpoint))});
  await page.waitForFunction(()=>document.querySelectorAll(".ct-map-anchor").length===2);
  await clickAction("player");assert.equal(await center(),"Center 71,31");
  await input().setInputFiles({name:"more.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...checkpoint,objects:[{x:72,y:41},{x:12,y:61}]}))});
  await page.waitForFunction(()=>document.querySelectorAll(".ct-map-anchor").length===3);
  await clickAction("reset");
  assert.equal(await center(),"Center 55,33");
  assert.ok(await map().evaluate(v=>{
   const r=v.getBoundingClientRect(),points=v.querySelectorAll("[data-ct-x]");
   return points.length>=15&&[...points].every(p=>{
    const b=p.getBoundingClientRect();
    return b.left>=r.left&&b.right<=r.right&&b.top>=r.top&&b.bottom<=r.bottom;
   });
  }),"Fit must include landmarks, player and imported anchors");
  await page.locator('[data-ct-map-point="wreath"]').click();assert.equal(await center(),"Center 97,6");
  await input().setInputFiles({name:"broken.json",mimeType:"application/json",buffer:Buffer.from("{")});
  await page.locator("[data-ct-map-status]").filter({hasText:"Import failed"}).waitFor();
  await clickAction("player");
  await input().setInputFiles({name:"invalid.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...checkpoint,mapId:"different"}))});
  await page.locator("[data-ct-map-status]").filter({hasText:"Import failed"}).waitFor();assert.equal(await page.locator(".ct-map-anchor").count(),3);
  assert.deepEqual(await committed(owner),seeded,"Map operations must not modify event records");
  await checkbox("snowball").check();assert.equal(await page.locator('[data-ct-map-point="snowball"].done').count(),1);
  assert.equal((await committed(owner)).days["2026-12-21"].coupons,1,"Game win must not automatically award coupon");
  await page.locator('[data-event-fold="daily-results"] summary').click();
  const coupon=page.locator('[data-event-form="day"] [name="coupons"]');await coupon.fill("2");await page.locator('[data-event-form="day"] button[type="submit"]').click();
  let saved=await committed(owner);assert.equal(saved.days["2026-12-21"].coupons,2);assert.deepEqual(saved.days["2026-12-20"],seeded.days["2026-12-20"]);assert.deepEqual(saved.balances,seeded.balances);assert.deepEqual(saved.spawn,seeded.spawn);
  const expected=structuredClone(seeded);
  expected.days["2026-12-21"].games.snowball=true;
  expected.days["2026-12-21"].coupons=2;
  assert.deepEqual(saved,expected);
  await page.getByRole("tab",{name:"Guide",exact:true}).click();
  const detail=page.locator(".event-guide-extra").filter({hasText:"All nine mini-games and coordinates"});await detail.locator("summary").click();assert.equal(await detail.getAttribute("open"),"");
  await detail.locator("summary").click();assert.equal(await detail.getAttribute("open"),null);
  const sources=page.locator(".event-guide-extra").filter({hasText:"References & external tools"});await sources.locator("summary").click();
  assert.equal(await sources.locator('a[href="https://torn.report/christmas"]').count(),1);
  assert.equal(await sources.locator('a[href="https://witunited.com/christmas"]').count(),1);
  await sources.locator("summary").click();
  await page.getByRole("tab",{name:"Collection",exact:true}).click();
  const globe=id=>page.locator('[data-event-group="globes"][data-event-id="'+id+'"]');
  assert.equal(await page.locator('[data-event-group="globes"]').count(),21);
  assert.equal(await globe("Tree").isChecked(),true);
  assert.equal(await globe("Candy Cane").isChecked(),false);
  await globe("Candy Cane").check();
  expected.globes["Candy Cane"]=true;
  saved=await committed(owner);assert.deepEqual(saved,expected,"New globe mark changes only the existing named dictionary");
  await page.locator('[data-event-fold="globe-routes"] summary').click();
  assert.equal(await page.locator('[data-event-fold="globe-routes"]').getAttribute("open"),"");
  assert.ok(await page.locator('[data-event-fold="globe-routes"]').getByText("StarTorn Valley",{exact:true}).isVisible());
  await page.getByRole("tab",{name:"Dashboard",exact:true}).click();assert.equal(await page.locator(".ct-map-anchor").count(),3);
  await page.reload();await page.waitForFunction(()=>typeof tornEventsGuide!=="undefined");await selectOwner(owner);
  assert.deepEqual(await committed(owner),saved,"Daily and collection records survive reload");assert.equal(await globe("Candy Cane").isChecked(),true);assert.equal(await checkbox("snowball").isChecked(),true);assert.equal(await page.locator(".ct-map-anchor").count(),0,"Map imports must be session-only");
  await input().setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(checkpoint))});await page.waitForFunction(()=>document.querySelectorAll(".ct-map-anchor").length===2);
  await selectOwner(other);assert.equal(await page.locator(".ct-map-anchor").count(),0,"Owner resets imported map");assert.equal(await checkbox("snowball").isChecked(),false);assert.equal(await globe("Candy Cane").isChecked(),false);
  await checkbox("wreath").check();
  assert.equal((await committed(other)).days["2026-12-21"].games.wreath,true);
  await selectOwner(owner);assert.equal(await checkbox("snowball").isChecked(),true);assert.deepEqual(await committed(owner),saved);
  assert.deepEqual(errors,[],"Uncaught application error");
  console.log("PASS: integrated desktop map, checklist, session import, guide and synthetic account persistence. All external requests blocked ("+outbound.length+" attempted assets/requests).");
 }finally{await ctx.close();await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
