"use strict";
// Pure evidence boundary: no network, persistence, credentials or game actions.
// Only caller-owned evidence and reviewed policy can qualify an envelope.
const tornTravelForecast=(()=>{
 const C=typeof tornTravelConfig!=="undefined"?tornTravelConfig:require("./travel-config.js");
 const M=typeof tornTravelModel!=="undefined"?tornTravelModel:require("./travel-model.js");
 const F=typeof tornOpportunityFunding!=="undefined"?tornOpportunityFunding:require("./opportunity-funding.js");
 const MAX_ROWS=64,MAX_AGE=300000;
 const productionPolicy=Object.freeze([]);
 const integer=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
 const ownerId=x=>typeof x==="number"&&integer(x,1)?String(x):typeof x==="string"&&/^[1-9]\d*$/.test(x)&&integer(Number(x),1)?x:null;
 const token=x=>typeof x==="string"&&/^[a-zA-Z0-9_.:-]{1,100}$/.test(x);
 const fresh=(at,now)=>integer(at,1,now)&&now-at<=MAX_AGE;
 const result=(status,reason,rows=[],candidates=[])=>({status,reason,rows,candidates});
 const key=x=>JSON.stringify([x?.marketKey,x?.mode,x?.departureAt]);
 function adapt(snapshot,context={},policy=productionPolicy){
  const {now,owner,mode,profile,marketEvidence=[],fundingContext={},fundingSettings={}}=context;
  if(snapshot==null)return result("unavailable","No verified arrival forecast supplied.");
  if(!integer(now,1)||!ownerId(owner)||snapshot.schemaVersion!==1||ownerId(snapshot.owner)!==ownerId(owner)||
     !token(snapshot.producer)||!token(snapshot.modelVersion)||!token(snapshot.calibrationVersion)||
     !integer(snapshot.generatedAt,1,now)||!integer(snapshot.validThrough,snapshot.generatedAt)||
     !Array.isArray(snapshot.rows)||snapshot.rows.length>MAX_ROWS)return result("invalid","Malformed or foreign forecast envelope.");
  if(!fresh(snapshot.generatedAt,now)||snapshot.validThrough<now)return result("stale","Forecast envelope expired.");
  const approved=Array.isArray(policy)&&policy.find(p=>p?.producer===snapshot.producer&&p.modelVersion===snapshot.modelVersion&&
    p.calibrationVersion===snapshot.calibrationVersion&&p.status==="approved"&&integer(p.validThrough,now)&&integer(p.maxHorizonMs,1)&&
    Array.isArray(p.scopes)&&p.scopes.length<=MAX_ROWS);
  const counts=new Map(),ids=new Map();
  for(const x of snapshot.rows){counts.set(key(x),(counts.get(key(x))??0)+1);ids.set(x?.id,(ids.get(x?.id)??0)+1);}
  const rows=[],candidates=[];
  const add=(x,status,reason)=>rows.push({id:token(x?.id)?x.id:null,marketKey:token(x?.marketKey)?x.marketKey:null,status,reason});
  for(const x of snapshot.rows){
   if(!x||!token(x.id)||counts.get(key(x))!==1||ids.get(x.id)!==1||
      !M.country(x.country)||!integer(x.itemId,1)||x.marketKey!==x.country+":"+x.itemId||C.marketOverrides[x.marketKey]?.active===false||
      !C.modes.some(m=>m.id===x.mode)||!integer(x.quantity,1,99)||!C.providers.some(p=>p.id===x.source)||
      !integer(x.sourceTimestamp,1,snapshot.generatedAt)||!integer(x.departureAt,snapshot.generatedAt)||
      !integer(x.arrivalAt,x.departureAt+1)||!integer(x.purchaseAt,x.arrivalAt)||!integer(x.returnBy,x.purchaseAt+1)||
      !integer(x.validThrough,x.departureAt,snapshot.validThrough)||
      !["watch","calibrated"].includes(x.kind)||(x.kind==="watch"?x.fullLoadChance!=null:
      !Number.isFinite(x.fullLoadChance)||x.fullLoadChance<0||x.fullLoadChance>1)){
    add(x,"invalid","Malformed, duplicate or contradictory forecast row.");continue;
   }
   if(!fresh(x.sourceTimestamp,now)||x.validThrough<now||x.departureAt<now){add(x,"stale","Observation or departure expired.");continue;}
   // A self-asserted calibrated flag is insufficient; match exact scope.
   const horizon=x.purchaseAt-x.sourceTimestamp;
   if(x.kind!=="calibrated"||!approved||horizon>approved.maxHorizonMs||approved.validThrough<x.purchaseAt||
      !approved.scopes.some(s=>s?.marketKey===x.marketKey&&s.quantity===x.quantity&&s.source===x.source)){
    add(x,"watch-only","No approved full-load calibration for this forecast scope.");continue;
   }
   if(!profile||ownerId(profile.owner)!==ownerId(owner)||!fresh(profile.observedAt,now)||!integer(profile.validThrough,x.returnBy)||
      x.mode!==mode||!Array.isArray(marketEvidence)||marketEvidence.length>MAX_ROWS){
    add(x,"watch-only","Account travel mode/profile or market context unresolved.");continue;
   }
   const matching=marketEvidence.filter(e=>e?.stock?.marketKey===x.marketKey);
   const market=matching.length===1?matching[0]:null,stock=market?.stock;
   if(!stock||stock.schemaVersion!==1||stock.active!==true||stock.country!==x.country||stock.itemId!==x.itemId||
      stock.source!==x.source||stock.sourceTimestamp!==x.sourceTimestamp||!integer(stock.stock)||
      !integer(stock.foreignPrice,1)||!integer(stock.observedAt,stock.sourceTimestamp,snapshot.generatedAt)||
      !token(market.category)||!integer(market.resalePrice,1)||!fresh(market.priceObservedAt,now)||
      market.priceObservedAt>snapshot.generatedAt||!integer(market.taxBps,0,10000)){
    add(x,"watch-only","Independent normalized stock or resale price evidence unresolved.");continue;
   }
   const route=M.route(x.country,x.mode,profile),it=M.itinerary(route,x.departureAt);
   const cap=M.capacityAt(x.mode,market.category,profile,x.purchaseAt);
   const capacityObserved=cap.source==="confirmed-free-slots"?profile.confirmedFreeSlots?.observedAt:profile.perksObservedAt;
   if(!route||!it||!cap.known||cap.slots!==x.quantity||!fresh(capacityObserved,now)||
      x.arrivalAt!==it.arrivalAt||x.purchaseAt!==it.purchaseAt||x.returnBy!==it.returnBy){
    add(x,"watch-only","Full-load capacity or conservative route timing unresolved.");continue;
   }
   const e=M.economics({capacity:cap.slots,unitPrice:stock.foreignPrice,resalePrice:market.resalePrice,
     fare:route.fare,taxBps:market.taxBps,flightSeconds:it.flightSeconds,elapsedSeconds:it.elapsedSeconds});
   // Failure means no purchase and loss of modeled fare, not partial revenue.
   if(!e||x.successNet!==e.net||x.failureNet!==-route.fare||!Number.isSafeInteger(x.successNet)){
    add(x,"invalid","Forecast economics disagree with independently modeled fare, tax or full load.");continue;
   }
   const funding=F.assess(e.cash,fundingContext,fundingSettings);
   const expected=x.fullLoadChance*e.net+(1-x.fullLoadChance)*(-route.fare);
   candidates.push({owner:ownerId(owner),destination:route.destination,marketKey:x.marketKey,itemId:x.itemId,mode:x.mode,quantity:x.quantity,
    calibrated:true,observedAt:x.sourceTimestamp,validThrough:x.validThrough,departureAt:x.departureAt,arrivalAt:x.arrivalAt,purchaseAt:x.purchaseAt,
    returnBy:x.returnBy,fullLoadChance:x.fullLoadChance,successNet:e.net,failureNet:-route.fare,expected,funding,
    provenance:{producer:snapshot.producer,modelVersion:snapshot.modelVersion,calibrationVersion:snapshot.calibrationVersion,source:x.source,generatedAt:snapshot.generatedAt}});
   add(x,"qualified","Calibrated evidence; subject to shared activity and risk policy.");
  }
  const status=candidates.length?"qualified":rows.some(x=>x.status==="watch-only")?"watch-only":rows.some(x=>x.status==="invalid")?"invalid":rows.length?"stale":"unavailable";
  return result(status,status==="qualified"?"Qualified evidence available for policy review.":status==="watch-only"?"Arrival evidence is watch-only; no departure recommendation.":status==="stale"?"Arrival evidence expired.":status==="invalid"?"Arrival evidence invalid.":"No forecast rows supplied.",rows,candidates);
 }
 // No production producer or calibration approved. Future integration must
 // provide reviewed policy and independent account/market evidence.
 function forActions(snapshot,context){return adapt(snapshot,context,productionPolicy);}
 return {adapt,forActions,MAX_ROWS,MAX_AGE};
})();
if(typeof module!=="undefined")module.exports=tornTravelForecast;
