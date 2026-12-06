"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
// Source-order assertions must be independent of checkout line endings.
const source=fs.readFileSync(path.join(__dirname,"..","guide.js"),"utf8").replace(/\r\n/g,"\n");
const boot=source.indexOf("\nrenderDirectory();\nconst sidebarDisclosure");
const declaration=source.indexOf("let factionRenderSnapshot=null;");
assert.ok(boot>0&&declaration>=0&&declaration<boot,"Faction render state must be initialized before initial renderProfile/updateRefreshUI");
assert.ok(source.indexOf("let factionNavVisible=false;")<boot);
assert.ok(source.indexOf('byId("profile-form").addEventListener("submit"')>boot);
const a=source.indexOf("function syncFactionNavigation(){"),b=source.indexOf("function updateRefreshUI(){",a);
const sync=source.slice(a,b);
const locals=source.slice(source.indexOf("let factionNavVisible=false;"),source.indexOf("function renderDirectory()"));
let snapshot=null,rendered=0,refreshed=0;
const run=new Function("tornGuideApi","tornFactionRoster","renderDirectory","renderRoute","renderTopic","location","document",locals+sync+"\nsyncFactionNavigation();return syncFactionNavigation;")({factionAccess:()=>({snapshot})},{refreshStatus:()=>refreshed++},()=>{},()=>{},()=>rendered++,{hash:"#faction-management"},{querySelectorAll:()=>[]});
assert.equal(refreshed,1);
snapshot={owner:11,faction:9};run();assert.equal(refreshed,2);
snapshot=null;run();assert.equal(refreshed,3);
console.log("Startup faction state initialized before connection-handler registration; first render and access changes execute.");
