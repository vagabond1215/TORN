"use strict";
// Pure travel model; never reads localStorage, API keys, DOM or wallet.
// Times are Unix milliseconds; flight durations are seconds.
const tornTravelModel=(()=>{
 const C=typeof tornTravelConfig!=="undefined"?tornTravelConfig:require("./travel-config.js");
 const integer=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 const country=id=>C.countries.find(c=>c.id===id)??null;
 function resolveCountry(value){if(typeof value!=="string")return null;const n=value.trim().toLowerCase(),aliases={uk:"united_kingdom","u.k.":"united_kingdom",uae:"united_arab_emirates","u.a.e.":"united_arab_emirates",cayman:"cayman_islands"};return country(aliases[n]??n)??C.countries.find(c=>[c.name,c.city].some(x=>x.toLowerCase()===n))??null;}
 const categoryOf=s=>/flowers?/i.test(s)?"Flower":/plush(?:ie|ies|y)?/i.test(s)?"Plushie":null;
 const related=s=>/(travel|carry)/i.test(s)&&/(capacity|items?)/i.test(s);
 const parse=(s,patterns)=>{for(const p of patterns){const m=p.exec(s);if(m&&integer(Number(m[1]),0,50))return Number(m[1]);}return null;};
 function generalBonus(s){if(categoryOf(s)||!related(s))return null;return parse(s,[/(?:maximum\s+)?(?:travel(?:ing|ling)?\s+)?capacity\D{0,30}(?:by\s*)?\+?\s*(\d{1,2})(?!\d)/i,/(?:increase(?:s|d)?|additional|extra|adds?|plus|\+)\D{0,40}(\d{1,2})(?!\d)\s*(?:additional\s*)?(?:travel(?:ing|ling)?\s*)?(?:items?|capacity)/i,/(?:travel(?:ing|ling)?\s*)?(?:items?|capacity)\D{0,30}(?:by|of|to|plus|\+)?\D{0,8}(\d{1,2})(?!\d)/i,/carry(?:ing)?\D{0,12}(\d{1,2})(?!\d)\D{0,20}(?:additional\s*)?items?/i]);}
 function categoryBonus(s){const category=categoryOf(s);if(!category||!/(travel|carry|abroad)/i.test(s))return null;return parse(s,[/carry(?:ing)?\D{0,20}(\d{1,2})(?!\d)\D{0,24}(?:additional\s*)?(?:flowers?|plush(?:ie|ies|y)?)/i,/(?:\+|adds?|additional|extra|increase(?:s|d)?)?\D{0,20}(\d{1,2})(?!\d)\D{0,20}(?:additional\s*)?(?:flowers?|plush(?:ie|ies|y)?)\D{0,20}(?:abroad|travel(?:ing|ling)?)/i,/(?:flowers?|plush(?:ie|ies|y)?)\D{0,30}(?:travel|carry|carrying|capacity|items?)\D{0,30}(?:by|of|plus|\+)?\D{0,8}(\d{1,2})(?!\d)/i]);}
 // Adapted from CurrentCapacity.ps1. An incomplete or unrecognized bucket
 // never establishes full capacity. Property/stock base upgrades do not stack.
 function parsePerks(payload,{complete=false}={}){
  const p=payload?.perks,issues=[],recognized=[],category={Flower:0,Plushie:0},categoryKnown={Flower:complete,Plushie:complete};let suitcase=0,active=0,generalKnown=complete;
  if(!p||typeof p!=="object"||Array.isArray(p))return {generalKnown:false,categoryKnown:{Flower:false,Plushie:false},suitcase:0,active:0,category,recognized,issues:["No perks payload"]};
  for(const bucket of ["enhancer","faction","job","book"])if(!Array.isArray(p[bucket])){generalKnown=false;issues.push("Missing "+bucket+" bucket");if(bucket==="job")categoryKnown.Flower=categoryKnown.Plushie=false;}
  for(const [bucket,values] of Object.entries(p)){if(!Array.isArray(values))continue;for(const raw of new Set(values)){if(typeof raw!=="string"||!raw.trim())continue;const cat=categoryOf(raw);
   if(cat&&/(travel|carry|abroad)/i.test(raw)){const n=categoryBonus(raw);if(n===null){categoryKnown[cat]=false;issues.push(bucket+": unparsed "+cat+" bonus");}else{category[cat]+=n;recognized.push({bucket,category:cat,bonus:n});}continue;}
   if(!["enhancer","faction","job","book"].includes(bucket)||!related(raw))continue;
   const n=generalBonus(raw);if(n===null||(bucket==="enhancer"&&n>3)){generalKnown=false;issues.push(bucket+": unparsed general bonus");continue;}
   if(bucket==="enhancer")suitcase=Math.max(suitcase,n);else active+=n;recognized.push({bucket,category:null,bonus:n});
  }}
  return {generalKnown,categoryKnown,suitcase,active,category,recognized,issues};
 }
 // The caller must establish that capacity evidence is valid through purchase time.
 // Confirmed capacity overrides are actual free slots at purchase, not a bonus.
 function capacityAt(mode,itemCategory,profile,at){
  if(!C.modes.some(m=>m.id===mode)||!integer(at,1))return {known:false,reason:"Invalid mode or time"};
  const override=profile?.confirmedFreeSlots;
  if(override&&override.mode===mode&&override.category===itemCategory&&integer(override.slots,0,99)&&integer(override.observedAt,1)&&override.observedAt<=at&&integer(override.validThrough,at))return {known:true,slots:override.slots,source:"confirmed-free-slots"};
  const p=profile?.perks;
  if(!p?.generalKnown||!integer(profile.perksObservedAt,1)||profile.perksObservedAt>at||!integer(profile.perksValidThrough,at)||!integer(profile.occupiedSlots,0,99)||typeof profile.tourismAtPurchase!=="boolean")return {known:false,reason:"Capacity, occupied slots or event state unresolved at purchase"};
  const cat=["Flower","Plushie"].includes(itemCategory)?itemCategory:null;
  if(cat&&!p.categoryKnown?.[cat])return {known:false,reason:"Category bonus unresolved"};
  const base=C.countries[0].baseTravelCapacity[mode],bonus=cat?p.category[cat]:0;
  if(!integer(p.suitcase,0,3)||!integer(p.active,0,50)||!integer(bonus,0,50))return {known:false,reason:"Invalid perk totals"};
  const general=(base+p.suitcase+p.active)*(profile.tourismAtPurchase?2:1),total=general+bonus;
  if(!integer(total,0,99))return {known:false,reason:"Capacity outside supported range"};
  return {known:true,slots:Math.max(0,total-profile.occupiedSlots),total,general,categoryBonus:bonus,source:"current-perks"};
 }
 function route(id,mode,profile={}){
  const c=country(id),m=C.modes.find(x=>x.id===mode);if(!c||!m||!Array.isArray(profile.eligibleModes)||!profile.eligibleModes.includes(mode))return null;
  const book=profile.flightBookActive;if(typeof book!=="boolean")return null;
  let fare=c.travelCosts[mode];
  if(mode==="business"){if(profile.freeBusinessClass===true)fare=0;else return null;}
  if(!integer(fare))return null;
  // Unknown faction discount is not assumed: standard undiscounted fare is an allowance.
  if(mode==="standard"&&integer(profile.travelCostLevel,0,5))fare=Math.ceil(fare*(100-profile.travelCostLevel*15)/100);
  const seconds=(book?c.bookTravelSeconds:c.travelSeconds)[mode];if(!integer(seconds,1))return null;
  return {country:c.id,destination:c.name,mode,seconds,fare,standardFare:c.travelCosts.standard,source:C.referenceUrl,estimated:true};
 }
 function itinerary(r,departureAt,{purchaseSeconds=120,bufferPercent=3,deadline=null}={}){
  if(!r||!integer(r.seconds,1)||!integer(departureAt,1)||!integer(purchaseSeconds,0,3600)||!integer(bufferPercent,0,50))return null;
  if(deadline!==null&&!integer(deadline,1))return null;
  const arrivalAt=departureAt+r.seconds*1000,latestArrivalAt=departureAt+Math.ceil(r.seconds*(100+bufferPercent)/100)*1000,purchaseAt=latestArrivalAt+purchaseSeconds*1000,returnBy=purchaseAt+Math.ceil(r.seconds*(100+bufferPercent)/100)*1000;
  if(!integer(returnBy,1)||deadline!==null&&returnBy>deadline)return null;
  return {departureAt,arrivalAt,latestArrivalAt,purchaseAt,returnBy,flightSeconds:2*r.seconds,elapsedSeconds:(returnBy-departureAt)/1000};
 }
 function economics({capacity,unitPrice,resalePrice,fare,taxBps=500,flightSeconds,elapsedSeconds}){
  if(!integer(capacity,1,99)||!integer(unitPrice,1)||!integer(resalePrice,1)||!integer(fare)||!integer(taxBps,0,10000)||!integer(flightSeconds,1)||!integer(elapsedSeconds,flightSeconds))return null;
  const purchase=capacity*unitPrice,gross=capacity*resalePrice,cash=purchase+fare,tax=Math.floor(gross/10000)*taxBps+Math.floor((gross%10000)*taxBps/10000),net=gross-tax-cash;
  if(![purchase,gross,cash,tax,net].every(Number.isSafeInteger))return null;
  return {quantity:capacity,purchase,cash,gross,tax,net,profitPerFlightHour:net*3600/flightSeconds,profitPerElapsedHour:net*3600/elapsedSeconds,estimated:true};
 }
 return {country,resolveCountry,parsePerks,capacityAt,route,itinerary,economics};
})();
if(typeof module!=="undefined")module.exports=tornTravelModel;
