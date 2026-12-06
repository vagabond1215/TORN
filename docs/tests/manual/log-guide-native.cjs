"use strict";
// Complete Guide on loopback. The enabled and mixed variants exist only in HTTP responses.
const assert=require("node:assert/strict");
const {createServer}=require("node:http");
const {readFile}=require("node:fs/promises");
const {join}=require("node:path");
const {chromium}=require("playwright-core");
const manifest=require("../log-host-manifest.json");
const base=join(__dirname,"../..");
const gate="const DURABLE_LOG_ENABLED=false;";
const variants=new Set(["production","enabled","missing","missing-host","mixed"]);
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml"};
const server=createServer(async(req,res)=>{
  const [,mode,file]=new URL(req.url,"http://localhost").pathname.split("/");
  if(!variants.has(mode)||!/^[-a-z0-9.]+\.(html|js|css|svg)$/i.test(file??"")){res.writeHead(404).end();return;}
  try{
    let body=await readFile(join(base,file),"utf8");
    if(file==="index.html"&&mode!=="production"){
      const dependencies=manifest.orderedDependencies.filter(name=>name!=="log-host.js"&&(mode!=="missing"||name!=="log-archive.js"));
      body=body.replace(/  <script src="\.\/log-host\.js/,dependencies.map(name=>`  <script src="./${name}" defer></script>\n`).join("")+"  <script src=\"./log-host.js");
      if(mode==="missing-host")body=body.replace(/^.*src="\.\/log-host\.js.*\r?\n/m,"");
    }
    if(file==="guide.js"&&mode!=="production"){
      assert.equal(body.split(gate).length,2);
      body=body.replace(gate,"const DURABLE_LOG_ENABLED=true;");
    }
    if(file==="log-guide.js"&&mode==="mixed")body=body.replace("tick,manageApiWorker,retireApiWorker,","tick,");
    res.writeHead(200,{"Content-Type":types[file.slice(file.lastIndexOf("."))]}).end(body);
  }catch{res.writeHead(404).end();}
});

const fakeKey="0000000000000001";
const control=(p,action)=>p.locator(`[data-owned-action="${action}"]`);
const connect=p=>p.evaluate(key=>tornGuideApi.connect(key),fakeKey);
const metadata=p=>p.evaluate(async()=>{
  const archive=await tornLogArchive.open();
  try{return await archive.reviewSources(1,()=>true);}finally{archive.close();}
});
const waitStatus=(p,text)=>p.waitForFunction(text=>document.querySelector("[data-owned-status]")?.textContent.includes(text),text,{timeout:8000});

async function run(){
  let browser;
  try{
    await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
    const origin=`http://127.0.0.1:${server.address().port}`;
    browser=await chromium.launch({channel:"chrome",headless:true});
    for(const mode of variants){
      const context=await browser.newContext();
      try{
        const requests=[],errors=[];
        let logBarrier=null;
        await context.addInitScript(()=>{
          const now=Date.now;
          window.fixtureTimeOffset=0;
          Date.now=()=>now()+window.fixtureTimeOffset;
        });
        await context.route("**/*",async route=>{
          const url=new URL(route.request().url());
          if(url.origin===origin)return route.continue();
          if(url.origin!=="https://api.torn.com"||route.request().method()!=="GET")return route.abort();
          requests.push(url.pathname+url.search);
          if(url.pathname==="/v2/user/log"&&logBarrier)await logBarrier;
          const fixtures={
            "/v2/user/basic":{profile:{id:1,name:"Synthetic Guide",level:1}},
            "/v2/key/info":{info:{user:{id:1,faction_id:2},access:{faction:true}}},
            "/v2/faction/news":{news:[]},
            "/v2/faction/members":{members:[{id:1,name:"Synthetic Guide"}]},
            "/v2/faction/3/rankedwarreport":{rankedwarreport:{id:3}},
            "/v2/faction/balance":{balance:{faction:{money:1000},members:[{id:1,money:10}]}}
          };
          const payload=url.pathname==="/v2/user/log"?{
            log:[{id:"fixture:head",timestamp:Math.floor(Date.now()/1000),details:{id:123,category:"Fixture",title:"Synthetic Guide event"},data:{quantity:1},params:{}}],
            _metadata:{links:{prev:null,next:null}}
          }:fixtures[url.pathname]??{};
          await route.fulfill({json:payload,headers:{"Access-Control-Allow-Origin":"*"}}).catch(()=>{});
        });
        const logs=()=>requests.filter(path=>path.startsWith("/v2/user/log?"));
        const watch=p=>p.on("pageerror",error=>errors.push(error.message));
        const open=async(hash="log")=>{
          const p=await context.newPage();watch(p);
          p.setDefaultTimeout(10000);
          await p.goto(`${origin}/${mode}/index.html#${hash}`);
          return p;
        };
        const page=await open();
        // The preview and codec report a script-load error when their archive
        // global is absent. The Guide must still boot and block collection.
        const loadErrors=mode==="missing"?["tornLogArchive is not defined","tornLogArchive is not defined"]:[];
        assert.deepEqual(errors,loadErrors,`${mode} Guide boot`);
        assert.equal(await page.evaluate(()=>DURABLE_LOG_ENABLED),mode!=="production");
        await connect(page);
        if(mode==="production"){
          assert.equal(await page.locator("[data-owned-status]").count(),0);
          assert.equal(await page.locator("[data-log-api-toggle]").isEnabled(),true);
          // Advance the coordinator's clock without adding or invoking a scheduler.
          await page.evaluate(()=>{window.fixtureTimeOffset+=61000;});
          await page.locator("[data-log-results]").getByText(/Synthetic Guide event/).waitFor({timeout:8000});
          assert.equal(logs().length,1);
          await page.evaluate(()=>{
            tornLogGuide.request();
            const at=Date.now()-61000;
            const snapshot=(playerId,text)=>new CustomEvent("torn-guide-log-snapshot",{detail:{version:1,playerId,capturedAt:at,rows:[{at,text}],matched:1,skipped:0}});
            dispatchEvent(snapshot(1,"Synthetic Companion bridge row"));
            dispatchEvent(snapshot(2,"Foreign fixture row"));
          });
          assert.equal(await page.locator("[data-log-results]").getByText("Synthetic Companion bridge row").count(),1);
          assert.equal(await page.locator("[data-log-results]").getByText("Foreign fixture row").count(),0);
        }else if(mode!=="enabled"){
          await page.getByText(/Durable Log integration unavailable/).waitFor({timeout:3000});
          await page.evaluate(()=>{window.fixtureTimeOffset+=61000;});
          if(mode!=="mixed")await page.evaluate(()=>tornLogGuide.tick());
          // Wait for a normal full Guide scheduler tick. An older legacy
          // asset without the management hook must never be dispatched.
          await page.waitForFunction(()=>/^\d+:\d{2}$/.test(document.getElementById("refresh-age").textContent)&&!document.getElementById("refresh-age").textContent.startsWith("00:"));
          assert.equal(logs().length,0);
        }else{
          const other=await open();await connect(other);
          assert.equal(await page.locator("[data-log-api-toggle]").isDisabled(),true);
          await page.evaluate(()=>tornLogGuide.tick());
          assert.equal(logs().length,0);
          await control(page,"acquire").click();await waitStatus(page,"Ownership: owned");
          await control(page,"select").click();await waitStatus(page,"Worker: durable");
          await control(other,"acquire").click();await waitStatus(other,"occupied");
          assert.equal(logs().length,0);
          assert.equal((await metadata(page)).api.count,0);
          await control(page,"inspectStart").click();await control(page,"confirm").click();
          await waitStatus(page,"Collection: active");
          let unblock;
          logBarrier=new Promise(resolve=>{unblock=resolve;});
          try{
            const sent=page.waitForRequest(req=>new URL(req.url()).pathname==="/v2/user/log");
            await page.evaluate(()=>{window.fixtureTimeOffset+=61000;});
            await sent;
            await other.evaluate(()=>{window.fixtureTimeOffset+=61000;});
            const contested=await other.evaluate(()=>tornGuideApi.idleLogPage(null,{isCurrent:()=>true,verifyOnly:false}));
            assert.equal(contested.status,"busy","real shared transport lock across browser documents");
            assert.equal(logs().length,1);
            const foreground=page.waitForRequest(req=>new URL(req.url()).pathname==="/v2/user/basic");
            const rotation=connect(page);
            await foreground;
            await rotation;
          }finally{unblock();logBarrier=null;}
          await waitStatus(page,"Ownership: idle");
          assert.equal((await metadata(page)).api.count,0,"same-account rotation/foreground preemption fences late publication");
          await control(other,"acquire").click();await waitStatus(other,"Ownership: owned");
          await control(other,"select").click();await waitStatus(other,"Worker: durable");
          assert.equal((await metadata(other)).api.consent,true);
          assert.match(await other.locator("[data-owned-status]").textContent(),/Collection: inactive/);
          await control(other,"inspectStart").click();await control(other,"confirm").click();
          await waitStatus(other,"Collection: active");
          await other.evaluate(()=>{window.fixtureTimeOffset+=61000;});
          await waitStatus(other,"| saved");
          assert.equal((await metadata(other)).api.count,1);
          await control(other,"pause").click();await waitStatus(other,"| paused");
          await control(other,"release").click();await waitStatus(other,"Ownership: idle");
          assert.equal(logs().length,2);

          await page.evaluate(()=>{location.hash="war";});
          await page.waitForFunction(()=>tornGuideApi.factionAccess().snapshot?.rows?.length===1);
          await page.evaluate(()=>{location.hash="faction-management";});
          await page.locator('.nav-link[href="#faction-management"][aria-current="page"]').waitFor();
          await page.waitForFunction(()=>!tornGuideApi.state.loading);
          const warRead=kind=>page.evaluate(async kind=>{
            try{return {payload:await tornGuideApi.warSettlementRead({kind,faction:2,warId:3})};}
            catch(error){return {waiting:error.warWait===true,message:error.message};}
          },kind);
          await other.evaluate(()=>{
            window.fixtureSlot=navigator.locks.request("torn-guide-idle-log:1",()=>new Promise(resolve=>{window.fixtureReleaseSlot=resolve;}));
          });
          await other.waitForFunction(()=>typeof window.fixtureReleaseSlot==="function");
          try{
            await page.evaluate(()=>{window.fixtureTimeOffset+=180000;});
            assert.deepEqual(await warRead("report"),{waiting:true,message:"Shared API slot busy."});
            assert.equal(requests.includes("/v2/faction/3/rankedwarreport"),false);
          }finally{await other.evaluate(()=>{window.fixtureReleaseSlot();return window.fixtureSlot;});}
          assert.deepEqual(await warRead("report"),{payload:{rankedwarreport:{id:3}}});
          await page.evaluate(()=>{window.fixtureTimeOffset+=61000;});
          assert.deepEqual(await warRead("payoutBalance"),{payload:{balance:{faction:{money:1000},members:[{id:1,money:10}]}}});
          assert.equal(logs().length,2,"manual faction reads do not restart personal Log");
        }
        // Use the complete route handlers with synthetic connected state.
        for(const hash of ["calendar","stats","war","faction","profile"]){
          await page.evaluate(hash=>{location.hash=hash;},hash);
          const rendered=hash==="profile"?page.locator("#profile-form"):page.locator(`.nav-link[href="#${hash}"][aria-current="page"]`);
          await rendered.waitFor({timeout:5000});
        }
        assert.equal(await page.locator("#backup-dialog").count(),1);
        assert.deepEqual(errors,loadErrors,`${mode} route and scheduler errors`);
        console.log(`PASS: ${mode} complete Guide with intercepted transport`);
      }finally{await context.close();}
    }
  }finally{
    await browser?.close();
    if(server.listening)await new Promise(resolve=>server.close(resolve));
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
