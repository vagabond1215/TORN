"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
function run(){
 const m=JSON.parse(read("tests/log-host-manifest.json")),html=read("tests/log-host.browser.html"),index=read("index.html"),guide=read("guide.js");
 assert.equal(m.productionActivation,false);
 assert.equal(m.orderedDependencies.length,new Set(m.orderedDependencies).size);
 const actual=[...html.matchAll(/src="\.\.\/([^"]+)"/g)].map(x=>x[1]);
 assert.equal(JSON.stringify(actual),JSON.stringify([m.legacy,...m.orderedDependencies.flatMap(p=>p==="log-owned-ui.js"?["date-format.js",p]:[p])]));
 assert.equal(m.orderedDependencies.at(-1),"log-host.js");
 assert.ok(guide.includes("const DURABLE_LOG_ENABLED=false;"));
 for(const p of m.orderedDependencies){
   if(p==="log-host.js")assert.ok(index.includes("./"+p+"?"));
   else assert.ok(!index.includes("./"+p));
 }
 assert.ok(html.indexOf("./log-host-fixture-api.js")<html.indexOf("../log-guide.js"));
 assert.ok(html.indexOf("./log-host.browser.js")>html.indexOf("../log-host.js"));
 for(const p of ["tests/log-host-fixture-api.js","tests/log-host.browser.js","tests/manual/log-host-native.cjs","tests/manual/log-guide-native.cjs"])new Function(read(p));
 assert.ok(read("tests/manual/log-host-native.cjs").includes('await readFile(savedPath,"utf8")'));
 assert.ok(read("tests/manual/log-host-native.cjs").includes('call(a,"exactRows")'));
 assert.ok(read("tests/log-host.browser.js").includes("decodeSaved:"));
}
module.exports=run;if(require.main===module)run();
