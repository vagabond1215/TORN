"use strict";
// NODE_PATH must expose playwright-core. Run from a clean checkout.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const path=require("node:path");
const root=path.resolve(__dirname,"../.."), origin="http://127.0.0.1:17879";
(async()=>{
  const browser=await chromium.launch({channel:"chrome",ignoreDefaultArgs:["--no-sandbox"]});
  try{
    const page=await browser.newPage();
    await page.route("**/*",route=>{
      const url=new URL(route.request().url()),file=path.resolve(root,"."+decodeURIComponent(url.pathname));
      if(url.origin!==origin||!file.startsWith(root+path.sep))return route.abort();
      return route.fulfill({path:file}).catch(()=>route.abort());
    });
    await page.goto(origin+"/index.html#home");
    for(const width of [1440,481,480,390,375,371,370,360,320]){
      await page.setViewportSize({width,height:900});
      const [gap,top,clockHeight]=await page.evaluate(()=>{
        const rect=id=>document.getElementById(id).getBoundingClientRect();
        return [rect("tct-toggle").left-rect("refresh-top").right,rect("tool-quickbar").bottom,rect("tct-time").height];
      });
      console.log({width,gap,top,clockHeight});
      assert.ok(gap>=0,"Refresh and TCT overlap at "+width);
      assert.equal(top,72);
      assert.ok(clockHeight>0&&clockHeight<=35);
    }
    console.log("PASS 27 header geometry checks");
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
