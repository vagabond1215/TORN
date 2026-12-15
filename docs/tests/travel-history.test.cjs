"use strict";
const a=require("node:assert/strict"),H=require("../travel-history.js");
const T=1787327100000,M=60000,market="united_kingdom:206";
const obs=(at,stock,source="prometheus",price=700000)=>({marketKey:market,country:"united_kingdom",itemId:206,active:true,stock,foreignPrice:price,source,sourceTimestamp:at,observedAt:at});
const feed=(s,at,stock,source,price)=>H.reduce(s,obs(at,stock,source,price),at);
let s=H.create(market);s=feed(s,T,100);s=feed(s,T+M,0);a.equal(s.cycles.length,0);
s=feed(s,T+2*M,0);s=feed(s,T+3*M,100);s=feed(s,T+4*M,70);s=feed(s,T+5*M,29);s=feed(s,T+6*M,28);s=feed(s,T+7*M,0);
a.equal(s.cycles.length,1);a.deepEqual(s.cycles[0].restock,{lower:M,upper:3*M});a.deepEqual(s.cycles[0].availability,{lower:3*M,upper:5*M});a.deepEqual(s.cycles[0].thresholds["qty:29"],{lower:2*M,upper:4*M});
let b=Object.values(s.months)[0];a.equal(b.cycles,1);a.equal(b.price.count,8);a.equal(b.coverageMs,7*M);a.equal(b.availabilityUpper.histogram.reduce((n,x)=>n+x,0),1);
let dup=feed(s,T+7*M,0);a.equal(dup.quality.duplicate,1);a.equal(Object.values(dup.months)[0].price.count,8);a.equal(s.quality.duplicate,0);
let bad=feed(s,T+7*M,10);a.equal(bad.quality.conflict,1);a.equal(bad.zero,null);bad=feed(bad,T+8*M,100);a.equal(bad.active,null);
let gap=feed(s,T+20*M,100);a.equal(gap.active,null);a.equal(gap.quality.gap,1);
let sw=feed(s,T+8*M,100,"yata");a.equal(sw.active,null);a.equal(sw.quality.providerSwitch,1);
let up=feed(s,T+8*M,100);up=feed(up,T+9*M,110);a.equal(up.quality.upward,1);a.equal(up.active,null);
let t=T+7*M;for(let i=0;i<40;i++){t+=M;s=feed(s,t,0);t+=M;s=feed(s,t,100);t+=M;s=feed(s,t,80);t+=M;s=feed(s,t,60);t+=M;s=feed(s,t,0);}
a.equal(s.cycles.length,32);a.equal(Object.values(s.months)[0].cycles,41);
const restock=H.nextRestock(s,t);a.equal(restock.status,"watch");a.equal(restock.samples,8);a.equal(Object.hasOwn(restock,"probability"),false);
t+=M;s=feed(s,t,100);const arrival=H.arrivalEvidence(s,29,t+M,t);a.equal(arrival.status,"watch");a.equal(arrival.samples,32);a.equal(arrival.hits+arrival.misses+arrival.ambiguous,32);a.equal(Object.hasOwn(arrival,"probability"),false);a.equal(H.arrivalEvidence(s,31,t+M,t).status,"watch");
a.equal(H.nextRestock(s,t+10*M).status,"learning");a.equal(H.reduce(s,{...obs(t+M,0),active:false},t+M).quality.stale,1);
const old=s,far=Date.UTC(2030,0,1);s=feed(s,far,0);a.equal(Object.keys(s.months).length,1);a.equal(s.cycles.length,32);a.equal(Object.keys(old.months).length,1);
let cross=H.create(market),end=Date.UTC(2026,7,31,23,59);cross=feed(cross,end,50);cross=feed(cross,end+2*M,0);a.equal(cross.months["2026-08"].coverageMs,M);a.equal(cross.months["2026-09"].coverageMs,M);


 s=old; // Restore the active cycle before the retention time jump.
 // All model-supported capacities, including formerly unsupported quantities.
 a.equal(H.slots.length,99);
 for(let q=1;q<=99;q++){a.equal(H.slots[q-1],q);a.equal(Object.hasOwn(s.cycles.at(-1).thresholds,"qty:"+q),true);}
 a.equal(H.arrivalEvidence(s,100,t+M,t).status,"learning");
 const sameTimeSwitch=feed(s,t,100,"yata");
 a.equal(sameTimeSwitch.quality.conflict,s.quality.conflict+1);
 a.equal(sameTimeSwitch.active,null);
 let mixed=feed(s,t+M,0,"yata");
 mixed=feed(mixed,t+2*M,100,"yata");
 mixed=feed(mixed,t+3*M,60,"yata");
 mixed=feed(mixed,t+4*M,0,"yata");
 mixed=feed(mixed,t+5*M,100,"yata");
 a.equal(H.arrivalEvidence(mixed,29,t+6*M,t+5*M).status,"learning");
 a.equal(H.nextRestock(feed(mixed,t+6*M,0,"yata"),t+6*M).status,"learning");

console.log("Compact travel history, capacity coverage, source isolation and retention checks passed.");
