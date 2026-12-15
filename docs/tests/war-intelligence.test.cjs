"use strict";
const assert=require("node:assert/strict"),M=require("../war-intelligence.js"),S=require("../war-settlement.js");
const now=1700000000000,sec=now/1000;
const w=(id,start,end,winner,score=0,other=0,target=100)=>({id,start,end,winner,target,factions:[{id:2,name:"Own",score,chain:0},{id:3,name:"Other",score:other,chain:5}]});
const p={rankedwars:[w(1,sec+100,0,null),w(2,sec-400,sec-200,2,220,100),w(3,sec-800,sec-500,3,40,150)]};
const rows=M.read(p,2,now,now,S);
assert.equal(M.select(rows,null,now).id,1);
assert.equal(M.select(rows,3,now).id,3);
assert.equal(M.phase(rows[0],now),"Scheduled");
assert.equal(M.phase(rows[0],now+101000),"Start due · refresh");
assert.deepEqual(M.lead(rows.find(x=>x.id===2)),{difference:120,target:100,progress:1});
assert.equal(M.lead(rows.find(x=>x.id===3)).difference,-110);
assert.deepEqual(M.history(rows,rows.find(x=>x.id===1)).map(x=>x.id),[2,3]);
assert.deepEqual(M.history(rows,rows.find(x=>x.id===2)).map(x=>x.id),[3]);
assert.equal(M.read(p,2,now+1,now,S).length,0);
assert.throws(()=>M.read(p,99,now,now,S),/another faction/);
const missing=w(4,sec-40,0,null);delete missing.factions[0].score;delete missing.target;
const m=M.read({rankedwars:[missing]},2,now,now,S)[0];
assert.equal(M.lead(m).difference,null);assert.equal(M.lead(m).target,null);
assert.equal(M.phase(m,now),"In progress · reported");
assert.equal(M.phase(m,now+901000),"Start due · refresh");
const archive=[{id:1,start:sec-500,end:sec-400,opponent:3,opponentName:"Other",result:"Victory"}];
assert.equal(M.merge(rows,archive).find(x=>x.id===1).end,sec-400);
assert.equal(M.merge([],archive)[0].ourScore,null);
assert.equal(M.select([],null,now),null);
assert.deepEqual(M.roster([{level:10,activity:"Online"},{level:20,activity:"Idle"},{level:null,activity:null}]),{members:3,averageLevel:null,online:1,idle:1,offline:0,unknown:1});
console.log("War intelligence model fixtures passed.");

assert.deepEqual(M.basic({basic:{id:3,members:76,capacity:80,respect:100,best_chain:500,rank:{name:"Silver II"}}},3),{members:76,capacity:80,respect:100,bestChain:500,rank:"Silver II"});
assert.throws(()=>M.basic({basic:{id:4,members:1,capacity:2}},3),/identity/);
assert.throws(()=>M.basic({basic:{id:3,members:10,capacity:1}},3),/member count/);
assert.equal(M.members({members:[{id:4,name:"X",level:12,last_action:{status:"Online"},status:{state:"Hospital"}}]}).availability.hospital,1);
assert.throws(()=>M.members({members:[{id:4,name:"X"},{id:4,name:"Y"}]}),/Invalid public member/);
assert.equal(M.jobs(rows[0],2).length,4);
assert.equal(M.jobs(rows.find(x=>x.id===2),2).length,1);
assert.equal(M.jobs(M.merge([],archive)[0],2).length,0);
assert.equal(M.parseJob({kind:"intelHistory",target:2},p,now,S).length,3);
assert.deepEqual(M.availability([{status:"Okay"},{status:"Jail"},{status:null}]),{okay:1,hospital:0,jail:1,traveling:0,abroad:0,unknown:1});

const oversized={rankedwars:[...Array.from({length:25},(_,i)=>w(100+i,sec-10000-i*1000,sec-9000-i*1000,2)),w(900,sec+200,0,null),{id:901,start:0,factions:[]}]};
const parsed=M.inspect(oversized,2,now,now,S);
assert.equal(parsed.rows.length,26);
assert.equal(parsed.issues.length,1);
assert.equal(M.select(parsed.rows,null,now).id,900);
const live=w(901,sec+100,0,null,0,0,8400);live.war_id=live.id;delete live.id;
const d=M.discover({rankedwars:[{id:999,start:0},w(2,sec-400,sec-200,2,220,100)]},now,{wars:{ranked:live}},now,2,now,S);
assert.equal(M.select(d.rows,null,now).id,901);
assert.equal(M.jobs(M.select(d.rows,null,now),2).length,4);
assert.equal(M.lead(M.select(d.rows,null,now)).target,8400);
assert.equal(M.discover(null,null,{wars:{ranked:live}},now-300001,2,now,S).rows.length,0);
assert.equal(M.inspect({rankedwars:[w(8,sec-200,sec-100,2),w(8,sec-200,sec-100,3)]},2,now,now,S).rows.length,0);
const stored=M.archiveRow(rows.find(x=>x.id===2),2,now);
assert.equal(stored.ourScore,220);
assert.equal(M.merge([], [stored],now,2)[0].target,100);
assert.equal(M.jobs(stored,2).length,0);
assert.equal(M.archiveRow(rows.find(x=>x.id===1),2,now),null);
assert.equal(M.archiveRow({...stored,at:now+1},2,now).ourScore,null);
assert.equal(M.archiveRow({...stored,opponent:2},2,now),null);
const C=require("../faction-data-cache.js");
const saved=C.mergeIntelHistory(null,rows,2,M,now);
assert.equal(saved.rows.length,2);
assert.equal(saved.rows.find(x=>x.id===2).ourScore,220);
assert.equal(C.mergeIntelHistory(saved,[{...rows.find(x=>x.id===2),at:now-1000,ourScore:1}],2,M,now).rows.find(x=>x.id===2).ourScore,220);

const active={id:20,source:"Torn API",start:sec-600,end:null,opponent:3,at:now};
const ar=(id,result,attacker=10,af=2,df=3,extra={})=>({id,ended:sec-10,is_ranked_war:true,result,attacker:{id:attacker,name:"Member "+attacker,faction:{id:af}},defender:{id:99,faction:{id:df}},...extra});
const attacks=[ar(1,"Attacked"),ar(2,"Mugged"),ar(3,"Hospitalized"),ar(4,"Assist"),ar(5,"Lost"),ar(6,"Stalemate"),ar(7,"Escape"),ar(8,"Timeout"),ar(9,"Interrupted"),ar(10,"Hospitalized",20,3,2),ar(11,"Mugged",20,3,2),ar(12,"Assist",20,3,2),ar(13,"Attacked",10,2,4),ar(14,"Attacked",10,2,3,{is_ranked_war:false}),ar(15,"Attacked",10,2,3,{ended:sec-601}),ar(16,"Mugged",null,3,2),ar(17,"Attacked",10,2,3,{is_interrupted:true}),ar(1,"Attacked")];
const done=[{from:sec-600,to:sec-300},{from:sec-400,to:sec-100}];
const summary=M.liveAttackSummary(active,2,attacks,done,{own:[{id:10,name:"Member 10"},{id:11,name:"Idle"}],opponent:[{id:20,name:"Member 20"}]},now);
assert.equal(summary.own,3);assert.equal(summary.opponent,3);assert.equal(summary.unattributed,1);
const member=summary.members.find(r=>r.id===10);
assert.deepEqual([member.leave,member.mug,member.hospitalize,member.assist,member.loss,member.stalemate,member.escape,member.timeout,member.other,member.attempts],[1,1,1,1,1,1,1,1,2,10]);
assert.equal(summary.members.find(r=>r.id===11).hits,0);
assert.equal(summary.members.find(r=>r.id===20).attempts,3);
assert.equal(summary.coverage.covered,501);assert.equal(summary.coverage.total,601);
assert.equal(M.liveAttackSummary(active,2,[],[],{},now).own,null);
assert.equal(M.liveAttackSummary(active,2,[],[{from:sec-600,to:sec}],{},now).own,0);
assert.equal(M.liveEligible(active,now),true);assert.equal(M.liveEligible({...active,at:now-901000},now),false);
assert.equal(M.liveEligible({...active,start:sec+1},now),false);assert.equal(M.liveEligible({...active,end:sec},now),false);
assert.deepEqual(M.liveWindows(100,1000),[{kind:"attacks",from:101,to:1000},{kind:"attacks",from:100,to:100}]);
assert.equal(M.liveAttackSummary(active,2,[ar(1,"Attacked"),ar(1,"Mugged")],done,{},now).own,0);
assert.equal(M.liveAttackSummary(active,2,[ar(1,"Attacked"),ar(1,"Mugged")],done,{},now).unattributed,1);

// Reconciliation distinguishes total logged vs individually attributed and score time.
const recon=M.liveAttackSummary({...active,at:now-5000},2,[
 ar(101,"Attacked",10,2,3,{respect_gain:3.25,ended:sec-20}),
 ar(102,"Assist",10,2,3,{respect_gain:1.5,ended:sec-10}),
 ar(103,"Hospitalized",null,2,3,{respect_gain:4,ended:sec-8}),
 ar(104,"Mugged",20,3,2,{respect_gain:2.25,ended:sec-1}),
 ar(105,"Hospitalized",null,null,2,{attacker:null,respect_gain:6}),
 ar(106,"Lost",10,2,3,{respect_gain:0}),
 ar(107,"Mugged",20,3,2,{respect_gain:null}),
 ar(101,"Attacked",10,2,3,{respect_gain:3.25,ended:sec-20})
],done,{},now);
assert.equal(recon.totals.own.hits,2);
assert.equal(recon.totals.own.attributedHits,1);
assert.equal(recon.totals.own.respect,8.75);
assert.equal(recon.totals.own.attributedRespect,4.75);
assert.equal(recon.totals.own.scoreRespect,8.75);
assert.equal(recon.totals.opponent.respect,8.25);
assert.equal(recon.totals.opponent.scoreRespect,6);
assert.equal(recon.totals.opponent.scoreMissing,1);
assert.equal(recon.totals.unknown.hits,0);
assert.equal(recon.totals.unknown.respect,0);
assert.equal(recon.totals.opponent.inferredHits,1);
assert.equal(recon.totals.opponent.inferredRespect,6);
assert.equal(recon.totals.opponent.attributedHits,2);
assert.equal(recon.opponent,3);
assert.equal(recon.members.find(x=>x.id===10).respect,4.75);
assert.equal(recon.cutoff,sec-5);
assert.equal(M.liveAttackSummary(active,2,[],[],{},now).known,false);

const stealth=M.liveAttackSummary(active,2,[
 ar(201,"Mugged",null,null,2,{attacker:null,respect_gain:5}),
 ar(202,"Mugged",null,null,2,{attacker:null,respect_gain:8,is_ranked_war:false}),
 ar(203,"Mugged",null,4,2,{respect_gain:9}),
 ar(204,"Mugged",null,null,3,{attacker:null,respect_gain:10}),
 ar(205,"Mugged",null,null,2,{attacker:null,respect_gain:7,ended:sec-601}),
 ar(206,"Lost",null,null,2,{attacker:null,respect_gain:0}),
 ar(207,"Mugged",33,null,2,{respect_gain:4})
],done,{},now);
assert.equal(stealth.opponent,1);
assert.equal(stealth.totals.opponent.inferredHits,1);
assert.equal(stealth.totals.opponent.inferredRespect,5);
assert.equal(stealth.totals.opponent.attributedHits,0);
assert.equal(stealth.totals.opponent.attempts,2);
assert.equal(stealth.members.length,0);
assert.equal(stealth.totals.unknown.hits,2);
assert.equal(stealth.totals.own.hits,0);

const eff=M.efficiency({attempts:4,hits:3,respect:12,respectMissing:0});assert.equal(eff.hitRate,75);assert.equal(eff.energy,100);assert.equal(eff.respectPerAttempt,3);assert.equal(eff.respectPer100Energy,12);assert.equal(M.efficiency({attempts:1,hits:1,respect:0,respectMissing:1}).respectPerAttempt,null);assert.equal(M.efficiency({attempts:0,hits:0,respect:0,respectMissing:0}),null);assert.equal(M.efficiency({attempts:1,hits:2,respect:0,respectMissing:0}),null);assert.equal(M.efficiency({attempts:1,hits:1,respect:0,respectMissing:0},false),null);
const review=M.contributionReview(recon,"opponent");assert.equal(review.overall.hits,3);assert.equal(review.overall.respectPerAttempt,null);assert.equal(review.unattributedAttempts,1);assert.equal(M.contributionReview({known:false},"own"),null);assert.equal(M.contributionReview(recon,"unknown"),null);
