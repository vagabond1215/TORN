/* Experimental Torn addiction-point model. Community approximations, not game-authoritative.
 * All timestamps epoch milliseconds; AP distinct from displayed penalty percentage. */
const tornTravelAddiction=(()=>{
 const finite=Number.isFinite, nonnegative=v=>finite(v)&&v>=0;
 const validRange=r=>r&&nonnegative(r.lower)&&nonnegative(r.upper)&&r.upper>=r.lower;
 const threshold=(p,m)=>143*Math.exp(p/(12*(1-m)));
 const DAY=86400000, DECAY=12600000;
 function iconRange({penalty,mitigation,rounding="uncertain",fresh}={}){
  if(fresh!==true||!Number.isInteger(penalty)||penalty<0||penalty>100||!nonnegative(mitigation)||mitigation>.5||!["floor","nearest","uncertain"].includes(rounding))return null;
  const lo=rounding==="floor"?penalty:penalty-.5;
  const hi=rounding==="nearest"?penalty+.5:penalty+1;
  return {lower:penalty===0?0:threshold(lo,mitigation),upper:threshold(hi,mitigation),experimental:true};
 }
 function naturalEvents(from,to){
  if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<0||to<from||to-from>366*DAY)return null;
  let at=Math.floor(from/DAY)*DAY+DECAY;if(at<=from)at+=DAY;
  const events=[];for(;at<=to;at+=DAY)events.push({at,id:"natural:"+at,kind:"delta",lower:-20,upper:-20});
  return events;
 }
 function project({initial,from,to,events=[],complete=false}={}){
  if(!validRange(initial)||complete!==true||!Array.isArray(events)||!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||to<from)return null;
  const seen=new Set();let lower=initial.lower,upper=initial.upper;
  const sorted=[...events].sort((a,b)=>(a?.at??0)-(b?.at??0));
  let previous=null;
  for(const e of sorted){
   if(!e||typeof e.id!=="string"||!e.id||seen.has(e.id)||!Number.isSafeInteger(e.at)||e.at<=from||e.at>to||e.at===previous||!finite(e.lower)||!finite(e.upper)||e.upper<e.lower)return null;
   seen.add(e.id);previous=e.at;
   if(e.kind==="delta"){lower=Math.max(0,lower+e.lower);upper=Math.max(0,upper+e.upper);}
   else if(e.kind==="scale"&&e.lower>=0&&e.upper<=1){lower*=e.lower;upper*=e.upper;}
   else return null;
  }
  return {lower,upper,experimental:true};
 }
 function xanaxGain(reduction){
  if(!nonnegative(reduction)||reduction>.5)return null;
  const ap=35*(1-reduction);
  return {lower:Math.floor(ap),upper:Math.ceil(ap)};
 }
 function urgency({health,observedAt,nextDrugAt,mitigation,thresholdPercent=3,eventsComplete=false,additionalEvents=[]}={}){
  const unknown=reason=>({urgency:"review",reason,experimental:true});
  if(health?.fresh!==true||!nonnegative(health.penalty)||!Number.isSafeInteger(observedAt)||!Number.isSafeInteger(nextDrugAt)||nextDrugAt<observedAt||!finite(thresholdPercent)||thresholdPercent<=0)return unknown("missing-evidence");
  const decay=naturalEvents(observedAt,nextDrugAt);
  if(!decay||eventsComplete!==true||!Array.isArray(additionalEvents))return unknown("incomplete-events");
  if(!decay.length&&!additionalEvents.length)return {urgency:health.penalty>=thresholdPercent?"high":"monitor",reason:"no-intervening-change",experimental:false};
  const initial=iconRange({penalty:health.penalty,mitigation,fresh:true});
  if(!initial)return unknown("unknown-icon-mapping");
  // Decay exactly at next dose has uncertain event order; do not assume it occurs first.
  if(decay.some(e=>e.at===nextDrugAt)||additionalEvents.some(e=>e?.at===nextDrugAt))return unknown("dose-event-order-ambiguous");
  const range=project({initial,from:observedAt,to:nextDrugAt,events:[...decay,...additionalEvents],complete:true});
  if(!range)return unknown("invalid-event-history");
  const cutoff={lower:threshold(thresholdPercent-.5,mitigation),upper:threshold(thresholdPercent,mitigation)};
  return {urgency:range.lower>=cutoff.upper?"high":range.upper<cutoff.lower?"monitor":"review",range,cutoff,decayCount:decay.length,experimental:true};
 }
 function effectiveness(count){return Number.isSafeInteger(count)&&count>=0?250000/Math.min(250000,2857+12.85*count):null;}
 function sessions(removal,count){
  if(!nonnegative(removal)||removal>100000||!Number.isSafeInteger(count)||count<0||count>Number.MAX_SAFE_INTEGER-100000)return null;
  let remaining=removal,n=0;
  while(remaining>1e-9&&n<100000){remaining-=effectiveness(count+n);n++;}
  return remaining>1e-9?null:n;
 }
 function estimate({range,target=0,lifetimeCount,discount,fare,historicalTotal}={}){
  if(!validRange(range)||!nonnegative(target)||!nonnegative(discount)||discount>.2||!nonnegative(fare)||!Number.isSafeInteger(lifetimeCount)||lifetimeCount<0)return null;
  const lo=sessions(Math.max(0,range.lower-target),lifetimeCount),hi=sessions(Math.max(0,range.upper-target),lifetimeCount);
  if(lo===null||hi===null)return null;
  const fee=250000*(1-discount),lower=Math.ceil(lo*fee+fare),upper=Math.ceil(hi*fee+fare);
  return {sessions:{lower:lo,upper:hi},fee,lower,upper,planningAllowance:nonnegative(historicalTotal)?Math.max(upper,historicalTotal):upper,experimental:true,source:"community-model-plus-historical-floor"};
 }
 return {iconRange,naturalEvents,project,xanaxGain,urgency,effectiveness,sessions,estimate};
})();
if(typeof module!=="undefined")module.exports=tornTravelAddiction;
