"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8");
const src=read("stats-sequencer.js"),crime=read("crime-guide.js");
const seq=new Function(src+"\nreturn tornTrainSequence;")();
for(const [id,types] of Object.entries({maxenergy:["xanax","candy","train"],prewarxanax:["xanax","train"],prewarrefill:["train","refill","train"],candytrain:["candy","train"]})){
 assert.deepEqual(seq.liveOpportunityActions(id).map(x=>x.type),types);
}
assert.equal(seq.liveOpportunityActions("jump"),null);
assert.equal(seq.steps.maxenergy.filter(x=>x.type==="xanax").length,2);
const mode=new Function("actionable",crime.slice(crime.indexOf("  function trainingExecutionMode("),crime.indexOf("  function energyPrepStatus("))+"\nreturn trainingExecutionMode;")(x=>["train","xanax","refill","candy","ecstasy","dvd","externalHappy"].includes(x.type));
const a=(type,at=0)=>({type,at,end:at,quantity:1,energy:type==="train"?150:null});
assert.equal(mode({id:"natural",cycleExecution:[a("train")]}),"continuous");
assert.equal(mode({id:"maxenergy",cycleExecution:[a("xanax"),a("candy"),a("train")]}),"batch");
assert.equal(mode({id:"maxenergy",cycleExecution:[a("xanax"),a("train"),a("xanax",25200),a("train",25200)]}),"structured");
assert.equal(mode({id:"prewarxanax",cycleExecution:[a("train"),a("xanax",25200),a("train",25200)]}),"structured");
assert.equal(mode({id:"jump",cycleExecution:[a("xanax"),a("dvd"),a("ecstasy"),a("train")]}),"structured");
assert.ok(read("training-recovery.js").includes('candytrain:"Candy Training"'));
assert.ok(crime.includes('trainingExecutionMode(trainingDraft.plan?.program)!=="continuous"'));
console.log("Adaptive opportunity template, execution mode, legacy plan and recovery wiring assertions passed.");
