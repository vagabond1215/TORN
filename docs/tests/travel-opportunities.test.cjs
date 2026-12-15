const A=require("node:assert/strict"), O=require("../travel-opportunities.js"),F=require("../travel-forecast.js");
const now=2000000000,profile={eligibleModes:["standard"],flightBookActive:false,perks:{generalKnown:true,categoryKnown:{Flower:true},suitcase:0,active:0,category:{Flower:0}},perksObservedAt:now,perksValidThrough:now+100000000,occupiedSlots:0,tourismAtPurchase:false};
const settings={availableCash:1000000,graceSeconds:0,minFallbackNet:0,minNet:0,minHourly:0};
const window={known:true,blocked:false,hardDeadline:now+4000000,softDeadline:null};
const x={country:"mexico",itemId:277,marketKey:"mexico:277",active:true,stock:100,sourceTimestamp:now,quoteAt:now,category:"Flower",foreignPrice:500,resalePrice:50000,history:[]};
const run=(args={})=>O.evaluate({now,country:"mexico",mode:"standard",profile,settings,window,markets:[x],...args});
A.equal(run().status,"watch-only");A.equal(run().trip.purchaseAt-run().trip.latestArrivalAt,15000);
A.equal(run().items.length,1);A.equal(run().items[0].economics.quantity,10);A.equal(run().opportunities.length,0);
A.equal(run({window:{...window,hardDeadline:now+1000}}).reason,"return-deadline");
A.equal(run({window:{...window,blocked:true}}).reason,"protected-window-unresolved");
A.equal(run({mode:"business"}).reason,"route-ineligible");
A.equal(run({markets:[{...x,sourceTimestamp:now-300001}]}).items.length,0);
A.equal(run({markets:[{...x,quoteAt:now+1}]}).items.length,0);
A.equal(run({settings:{...settings,availableCash:100}}).items.length,0);
A.equal(run({markets:[{...x,country:"japan"}]}).items.length,0);
A.equal(run({profile:{...profile,perksValidThrough:now}}).items.length,0);
const q=[0,100,100,100,0,0,100,100,100,0,0,100,100,100,0,0].map((quantity,i)=>({at:i*60000,quantity}));
const rows=F.reconcile(q,{issuedAt:900000});
const a=F.arrival(rows,{load:28,issuedAt:900000,arrivalAt:990000,minSamples:2});
A.equal(a.status,"watch-only");A.equal(a.calibrated,false);A.equal(a.assessment,"overlaps-typical-restock-window");
A.equal(F.arrival(rows,{load:28,issuedAt:1300000,arrivalAt:1400000,minSamples:2}).reason,"stale-or-missing-observation");
A.equal(F.arrival(rows,{load:28,issuedAt:900000,arrivalAt:990000}).reason,"insufficient-availability-history");
console.log("18 opportunity/arrival assertions passed");

 // Paired synthetic histories aligned to the same evaluation timestamp.
 function history(period,on,offset){
  return Array.from({length:period*10+offset+1},(_,i)=>({at:now-(period*10+offset-i)*60000,quantity:i%period<on?100:0}));
 }
 const long={...x,history:history(100,70,20),stock:100};
 const short={...x,itemId:206,marketKey:"mexico:206",category:"Drug",foreignPrice:1000,resalePrice:100000,history:history(30,4,4),stock:0};
 const paired=run({markets:[long,short]});
 A.equal(paired.items[0].forecast.classification,"long");
 A.equal(paired.items[1].forecast.classification,"short");
 const speculative=paired.opportunities.find(o=>o.speculative);
 A.equal(speculative.primary.itemId,206);
 A.equal(speculative.fallback.itemId,277);
 A.equal(speculative.cash,Math.max(speculative.primary.economics.cash,speculative.fallback.economics.cash));
 A.equal(speculative.evidence,"watch-only");
 A.equal(speculative.fallbackViable,false);
 A.equal(speculative.combinedChance,null);
 A.equal(run({markets:[short]}).opportunities.length,0);
 A.equal(run({markets:[long,short],settings:{...settings,minFallbackNet:1000000}}).opportunities.some(o=>o.speculative),false);
 console.log("10 paired-market assertions passed");
