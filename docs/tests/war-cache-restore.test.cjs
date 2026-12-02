"use strict";
const assert=require("node:assert/strict"),C=require("../faction-data-cache.js"),M=require("../war-settlement.js");
const now=Date.UTC(2026,11,2),start=1000000,end=1100000;
const history=(id,finish=end)=>({id,start,end:finish,winner:1,factions:[{id:1,name:"Own"},{id:2,name:"Enemy"}]});
const report={rankedwarreport:{id:10,start,end,factions:[{id:1,name:"Own",members:[{id:7,name:"A",attacks:1,score:1}]},{id:2,name:"Enemy"}]}};
const stale={version:1,at:now-86400000,payload:{rankedwars:[history(11)]}};
const restored=C.recoverHistory(stale,[{id:10,record:{version:1,at:now-86400000,payload:report}}],1,M,now);
assert.equal(restored.fresh,false);
assert.deepEqual(restored.rows.map(x=>x.id).sort(),[10,11]);
assert.equal(restored.rows.find(x=>x.id===10).opponentName,"Enemy");
assert.equal(C.recoverHistory(null,[{id:10,record:{version:1,at:now-86400000,payload:report}}],3,M,now).rows.length,0);
assert.equal(C.historyIndex(stale,{rankedwars:[history(12),history(13,0)]}).length,2);
assert.equal(C.historyIndex({...stale,index:[history(9),history(11)]},{rankedwars:[history(12)]}).length,3);
const jobs=[{kind:"attacks",from:100,to:101},{kind:"armory",from:50,to:100},{kind:"chains",from:100,to:101}];
const page=(kind,rows,next=null)=>({[kind]:rows,_metadata:{links:{next}}});
const data=new Map([[JSON.stringify(jobs[0]),page("attacks",[],"split")],[JSON.stringify({...jobs[0],from:101}),page("attacks",[{id:9,ended:101}])],[JSON.stringify(jobs[2]),page("chains",[{id:8,end:101,chain:50}])]]);
async function run(){
 const hits=[];
 const r=await C.restorePages(jobs,async j=>{hits.push(j);return data.get(JSON.stringify(j))??null;},M.page);
 assert.equal(r.pending.length,2);assert.equal(r.done.length,2);assert.equal(r.attacks.length,1);assert.equal(r.chains.length,1);assert.equal(r.reads,3);
 assert.equal(r.pending[0].from,100);assert.equal(r.pending[1].kind,"armory");assert.equal(hits.length,5);
 assert.equal(await C.restorePages(jobs,async()=>null,M.page,()=>false),null);
 const all=await C.restorePages(jobs,async j=>page(j.kind==="attacks"?"attacks":j.kind==="chains"?"chains":"news",[]),M.page);
 assert.equal(all.pending.length,0);assert.equal(all.done.length,3);
 console.log("Stale history recovery, orphan reports and non-blocking cached window restore passed.");
}
if(typeof module!=="undefined")module.exports=run();
