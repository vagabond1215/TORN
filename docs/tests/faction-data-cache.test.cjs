"use strict";
const assert=require("node:assert/strict"),C=require("../faction-data-cache.js");
const s={owner:1,faction:2},j={kind:"attacks",from:100,to:200},at=1000000;
assert.notEqual(C.warKey(s,j),C.warKey({...s,owner:3},j));
assert.notEqual(C.warKey(s,j),C.warKey({...s,faction:3},j));
assert.notEqual(C.warKey(s,j),C.warKey(s,{...j,to:201}));
assert.equal(C.warKey(s,j),C.warKey({...s,connection:"new"},j));
const r={version:1,at,payload:{}};
assert.equal(C.reusable(r,j,at+86400000),true);
assert.equal(C.reusable(r,{kind:"history"},at+300000),false);
assert.equal(C.reusable(r,{kind:"history"},at+299999),true);
assert.equal(C.reusable(r,{kind:"report"},at+86400000),true);
assert.equal(C.reusable(r,{...j,to:999},at+300000),false);
assert.equal(C.reusable(r,j,at-1),false);
assert.equal(C.reusable({...r,version:2},j,at),false);
const x=C.project(j,{attacks:[{id:1,ended:150,secret:"no",attacker:{id:9,name:"A",faction:{id:2,secret:"no"}}}],_metadata:{links:{next:null}}});
assert.equal(x.attacks[0].attacker.faction.id,2);
assert.ok(!JSON.stringify(x).includes("secret"));
const split=C.project(j,{attacks:[],_metadata:{links:{next:"https://api.example/?key=secret"}}});
assert.equal(split._metadata.links.next,"split");
assert.ok(!JSON.stringify(split).includes("secret"));
const rows=Array.from({length:2300},(_,i)=>({id:String(i),at:at+i,text:"entry",source:"main",secret:"no"}));
const merged=C.mergeNews(null,rows,at);
assert.equal(merged.rows.length,2300);
assert.equal(C.mergeNews(merged,rows,at+1).rows.length,2300);
assert.equal(C.mergeNews(merged,[{...rows[0],text:"changed"}],at+2).rows.length,2301);
assert.ok(!JSON.stringify(merged).includes("secret"));
console.log("Archive scope, freshness, projection and cumulative news passed.");

// Durable live attack evidence is independent of payout windows.
const w={id:12,start:100,opponent:3,end:null},page=(rows=[])=>({rows,split:[]});
const attack={id:7,ended:150,is_ranked_war:true,result:"Attacked",respect_gain:5,attacker:{id:9,name:"A",faction:{id:2}},defender:{id:10,faction:{id:3}},secret:"omit"};
const live=C.mergeLiveWar(null,w,j,page([attack]),at);
assert.equal(live.rows.length,1);assert.equal(live.done.length,1);
assert.ok(!JSON.stringify(live).includes("secret"));
assert.notEqual(C.liveKey(s,w),C.liveKey({...s,owner:4},w));
assert.notEqual(C.liveKey(s,w),C.liveKey(s,{...w,id:13}));
assert.notEqual(C.liveKey(s,w),C.warKey(s,j));
assert.deepEqual(C.restoreLiveWar(JSON.parse(JSON.stringify(live)),w,at),live);
const newer=C.mergeLiveWar(live,w,{...j,from:140,to:250},page([{...attack,attacker:null,respect_gain:null},{...attack,id:8,ended:240}]),at+1);
assert.equal(newer.rows.length,2);assert.equal(newer.rows[0].attacker.id,9);assert.equal(newer.rows[0].respect_gain,5);
assert.deepEqual(newer.done,[{kind:"attacks",from:100,to:250}]);
const empty=C.mergeLiveWar(newer,w,{...j,from:140,to:250},page(),at+2);
assert.equal(empty.rows.length,2);
assert.deepEqual(C.liveMissing(w,empty.done,300),[{from:251,to:300}]);
assert.deepEqual(C.liveMissing(w,[{from:110,to:120},{from:140,to:180}],200),[{from:100,to:109},{from:121,to:139},{from:181,to:200}]);
assert.equal(C.restoreLiveWar(live,{...w,id:13},at),null);
assert.equal(C.restoreLiveWar(live,w,at-1),null);
assert.throws(()=>C.mergeLiveWar(live,w,j,{rows:[],split:[j]},at),/Unvalidated/);
assert.equal(C.restoreLiveWar(newer,{...w,end:200},at+2).rows.length,1);

const late=C.mergeLiveWar(newer,w,j,page([{...attack,respect_gain:1}]),at);
assert.equal(late.rows.length,2);
assert.equal(late.rows[0].respect_gain,5);
assert.equal(late.at,at+1);
assert.deepEqual(C.restoreLiveWar(newer,{...w,end:200},at+2).done,[{kind:"attacks",from:100,to:200}]);

// A secondary checkpoint never replaces newer attack evidence or loses covered windows.
const both=C.combineLiveWar(live,newer,w,at+2);
assert.equal(both.rows.length,2);
assert.equal(both.rows[0].respect_gain,5);
assert.deepEqual(both.done,newer.done);
assert.deepEqual(C.combineLiveWar(null,live,w,at),live);
assert.equal(C.combineLiveWar(null,null,w,at),null);
assert.notEqual(C.liveBackupKey(s,w),C.liveBackupKey({...s,owner:4},w));
assert.notEqual(C.liveBackupKey(s,w),C.liveBackupKey(s,{...w,id:13}));

// Run the actual asynchronous fallback across independent module instances sharing browser storage.
(async()=>{
 const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
 const code=fs.readFileSync(path.join(__dirname,"../faction-data-cache.js"),"utf8");
 const values=new Map(),localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const instance=()=>{const context=vm.createContext({localStorage});vm.runInContext(code,context);return vm.runInContext("tornFactionDataCache",context);};
 const scope={owner:1,faction:2},war={id:12,start:100,opponent:3,end:null},job={kind:"attacks",from:100,to:200};
 const p={rows:[{id:7,ended:150,is_ranked_war:true,result:"Attacked",respect_gain:5,attacker:{id:9,faction:{id:2}},defender:{id:10,faction:{id:3}}}],split:[]};
 const first=await instance().putLiveWar(scope,war,job,p,1000000);assert.equal(first.storage,"backup");
 const restored=await instance().getLiveWar(scope,war,1000001);assert.equal(restored.rows.length,1);assert.equal(restored.rows[0].respect_gain,5);assert.equal(restored.storage,"backup");assert.equal(JSON.stringify(restored.done),JSON.stringify([job]));
 const updated=await instance().putLiveWar(scope,war,{...job,from:201,to:250},{rows:[],split:[]},1000002);assert.equal(updated.rows.length,1);
 assert.equal(JSON.stringify((await instance().getLiveWar(scope,war,1000003)).done),JSON.stringify([{kind:"attacks",from:100,to:250}]));
 console.log("Independent module reload with storage fallback passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
