"use strict";
const assert=require("node:assert/strict"),H=require("../faction-money-history.js"),R=require("../faction-financial-report.js");
const now=Date.parse("2026-12-10T12:00:00Z"),at=Date.parse("2026-12-09T23:59:59Z");
const tx=(id,text,t=at)=>H.transaction({id,text,at:t,source:"giveFunds"});
const debit=tx("debit","Officer decreased Alice's money balance by $100 from $200 to $100");
const cash=tx("cash","Alice was given $100 by Officer",at+2000);
const rival=tx("rival",cash.text,at+3000);
const leg=x=>({key:H.reviewKey(x),at:x.at,text:x.text}),link={id:"pair",memberId:5,member:"Alice",amount:100,cash:leg(cash),debit:leg(debit)};
const project=(rows,links=[link])=>H.financialEffects(rows,[],links,now);
const report=(rows,start,end=start,links=[link])=>R.report({rows,links,start,end,now});
let q=project([debit,cash]);
assert.equal(q.linkStatus.get(link.id),"complete");
assert.deepEqual(q.eligibleLinks,[link]);
assert.equal(q.effects.get(debit).cashDelta,0);assert.equal(q.effects.get(debit).memberDelta,-100);
assert.equal(q.effects.get(cash).cashDelta,-100);assert.equal(q.effects.get(cash).memberDelta,0);
assert.equal(report([debit,cash],"2026-12-09").totals.vaultOut,0);
assert.equal(report([debit,cash],"2026-12-10").totals.vaultOut,100);
assert.equal(report([debit,cash],"2026-12-09","2026-12-10").totals.net,0);
const original=JSON.stringify([debit,cash,rival]);
q=project([debit,cash,rival]);
assert.equal(q.linkStatus.get(link.id),"conflict");assert.equal(q.eligibleLinks.length,0);
for(const row of [debit,cash,rival]){
 const e=q.effects.get(row),r=report([debit,cash,rival],"2026-12-09","2026-12-10").rows.find(x=>x.id===row.id);
 assert.equal(e.factionDelta,null);assert.equal(e.memberDelta,null);assert.equal(r.factionDelta,e.factionDelta);assert.equal(r.cashDelta,e.cashDelta);assert.equal(r.reason,e.reason);
}
assert.equal(q.linked.get(debit).linkedRole,"conflict");assert.equal(q.linked.get(cash).linkedRole,"conflict");
assert.equal(JSON.stringify([debit,cash,rival]),original);
assert.equal(project([debit],[]).effects.get(debit).factionDelta,null);
assert.equal(debit.memberDelta,-100);assert.equal(debit.factionDelta,100); // original parse remains intact
assert.equal(report([debit],"2026-12-09","2026-12-09",[]).totals.factionKnown,0);
assert.equal(project([cash]).linkStatus.get(link.id),"incomplete");
assert.equal(project([cash]).effects.get(cash).cashDelta,-100);
assert.equal(project([cash,{...cash},debit]).eligibleLinks.length,0);
const w={kind:"cash",id:"review",warId:12,memberId:5,amount:100,linkId:link.id,cash:link.cash,debit:link.debit};
const period=report([debit,cash,rival],"2026-12-09","2026-12-10");
assert.equal(R.warAttributions([w],period.eligibleLinks,period.range).wars[0].conflicts,1);
assert.equal(R.warAttributions([w],period.eligibleLinks,period.range).wars[0].cash,0);
console.log("Cross-surface finance projection: raw evidence preserved, linked cash date, contested pair and war report agree.");
