"use strict";
const assert=require("node:assert/strict"),make=require("./log-owned-ui.browser.js");
const records=require("../log-records.js"),coverage=require("../log-coverage.js");
function run(){
 const now=Date.UTC(2026,11,6),player="1",initial=coverage.create(player);
 const first=records.decodePage(make("first",now,null),player,now);
 assert.equal(first.records.length,1);
 assert.equal(first.continuation,"terminal");
 const a=coverage.apply(initial,coverage.task(initial,now),first);
 assert.equal(a.ok,true);assert.equal(a.checkpoint.gap,null);
 const later=now+600000,second=records.decodePage(make("second",later,a.checkpoint.head),player,later);
 assert.equal(second.records.length,2);
 assert.equal(records.canonical(second.records[1]),records.canonical(first.records[0]));
 const b=coverage.apply(a.checkpoint,coverage.task(a.checkpoint,later),second);
 assert.equal(b.ok,true);assert.equal(b.checkpoint.gap,null);assert.equal(b.checkpoint.head.id,"second");
}
module.exports=run;if(require.main===module)run();
