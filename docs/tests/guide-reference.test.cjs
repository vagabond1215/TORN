"use strict";
const assert=require("node:assert/strict"),{groups,normalize,layout,content,available,buttonMarkup}=require("../guide-reference.js");
assert.deepEqual(normalize(null),{open:false,placement:"center"});
assert.deepEqual(normalize({open:"true",placement:"unknown"}),{open:false,placement:"center"});
assert.equal(layout({open:true,placement:"right"},true).effective,"right");
assert.equal(layout({open:true,placement:"right"},false).effective,"center");
assert.equal(layout({open:false,placement:"right"},true).effective,"center");
const catalog={stats:{title:"Stats",prompts:["Original training guidance"]},"faction-management":{title:"Faction Management"},faction:{title:"Faction",prompts:["Original faction guidance"]}};
assert.deepEqual(content("stats",catalog),{title:"Stats",points:["Original training guidance"]});
assert.equal(content("faction-management",catalog).title,"Faction Management");
assert.equal(content("unknown",catalog).title,"Using the Guide");
assert.equal(available(catalog).includes("faction-management"),false);
assert.equal(available(catalog).includes("faction"),true);
const ids=groups.flatMap(x=>x[1]);assert.equal(new Set(ids).size,ids.length);
console.log("Reference tile: defaults, mobile placement, original prompts, public guide selector, unique grouped routes passed.");

const button=buttonMarkup();assert.equal(button.includes("<span>Guide</span>"),false);assert.equal(button.includes('aria-label="Toggle Guide materials"'),true);assert.equal(button.includes('title="Guide materials"'),true);assert.equal(button.includes("<svg"),true);

// Events is an activity tab, never a separate sidebar category.
assert.deepEqual(groups.filter(([,ids])=>ids.includes("events")).map(([name])=>name),["Activities"]);
assert.ok(groups.find(([name])=>name==="Activities")[1].includes("racing"));
assert.ok(available({events:{title:"Events"}}).includes("events"));
assert.equal(content("events",{events:{title:"Events"}}).title,"Events");
