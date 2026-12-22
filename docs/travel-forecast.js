/* Pure experimental availability evidence. No live data or calibrated probability claims. */
const tornTravelForecast=(()=>{
 const finite=Number.isFinite;
 function reconcile(rows,{relativeTolerance=.02,absoluteTolerance=2,issuedAt}={}){
  if(!Array.isArray(rows)||!finite(issuedAt)||!finite(relativeTolerance)||relativeTolerance<0||relativeTolerance>1||!finite(absoluteTolerance)||absoluteTolerance<0)return [];
  const groups=new Map();
  for(const r of rows){if(!r||!finite(r.at)||r.at>issuedAt||!Number.isSafeInteger(r.quantity)||r.quantity<0)continue;
   if(!groups.has(r.at))groups.set(r.at,new Set());groups.get(r.at).add(r.quantity);}
  return [...groups].sort((a,b)=>a[0]-b[0]).map(([at,set])=>{
   const values=[...set].sort((a,b)=>a-b),min=values[0],max=values.at(-1),mean=values.reduce((a,b)=>a+b,0)/values.length;
   const compatible=!(min===0&&max>0)&&max-min<=Math.max(absoluteTolerance,mean*relativeTolerance);
   return {at,min,max,values,quantity:compatible?mean:null,quality:!compatible?"ambiguous":values.length>1?"averaged":"observed"};
  });
 }
 function state(row,load){return !row||row.quantity===null?"unknown":row.min>=load?"available":row.max<load?"insufficient":"unknown";}
 function windows(rows,{load,issuedAt,maxGapMs=300000}={}){
  if(!Number.isSafeInteger(load)||load<1||load>99||!finite(issuedAt)||!finite(maxGapMs)||maxGapMs<=0||!Array.isArray(rows))return [];
  const out=[];let prev=null,active=null;
  for(const r of rows.filter(r=>r&&finite(r.at)&&r.at<=issuedAt).sort((a,b)=>a.at-b.at)){
   const current=state(r,load);
   if(!prev||r.at-prev.at>maxGapMs||r.at<=prev.at||current==="unknown"||prev.state==="unknown"){active=null;}
   else if(current!==prev.state){
    if(active)out.push({state:active.state,startLower:active.lower,startUpper:active.upper,endLower:prev.at,endUpper:r.at,durationLower:Math.max(0,prev.at-active.upper),durationUpper:r.at-active.lower,knownAt:r.at});
    active={state:current,lower:prev.at,upper:r.at};
   }
   prev={at:r.at,state:current};
  }
  return out;
 }
 const median=a=>{const b=[...a].sort((x,y)=>x-y),i=Math.floor(b.length/2);return b.length%2?b[i]:(b[i-1]+b[i])/2;};
 function summarize(cycles,{issuedAt,flightMs,purchaseMs=15000,minSamples=8}={}){
  if(!Array.isArray(cycles)||!finite(issuedAt)||!finite(flightMs)||flightMs<=0||!finite(purchaseMs)||purchaseMs<=0||!Number.isInteger(minSamples)||minSamples<1)return {status:"unknown"};
  const valid=cycles.filter(c=>c&&finite(c.knownAt)&&c.knownAt<=issuedAt&&finite(c.durationLower)&&finite(c.durationUpper)&&c.durationLower>=0&&c.durationUpper>=c.durationLower);
  const stats=kind=>{const a=valid.filter(c=>c.state===kind);return a.length?{samples:a.length,medianLower:median(a.map(c=>c.durationLower)),medianUpper:median(a.map(c=>c.durationUpper))}:{samples:0,medianLower:null,medianUpper:null};};
  const available=stats("available"),insufficient=stats("insufficient");
  const classification=available.samples<minSamples?"unknown":available.medianLower>=flightMs+purchaseMs?"long":available.medianUpper<flightMs+purchaseMs?"short":"uncertain";
  return {status:"watch-only",classification,available,insufficient,purchaseMs,calibrated:false};
 }

 // Explicit zero-stock runs are distinct from below-load runs. Bounds are
 // observation brackets, not statistical confidence intervals.
 function arrival(rows,{load,issuedAt,arrivalAt,latestArrivalAt=arrivalAt,purchaseMs=15000,maxGapMs=300000,minSamples=8,lookback=32}={}){
  const unknown=reason=>({status:"watch-only",classification:"unknown",assessment:"unknown",reason,calibrated:false});
  if(!Array.isArray(rows)||!Number.isSafeInteger(load)||load<1||load>99||![issuedAt,arrivalAt,latestArrivalAt,purchaseMs,maxGapMs].every(finite)||arrivalAt<issuedAt||latestArrivalAt<arrivalAt||purchaseMs<=0||maxGapMs<=0||!Number.isInteger(minSamples)||minSamples<1||!Number.isInteger(lookback)||lookback<minSamples)return unknown("invalid-input");
  const data=rows.filter(r=>r&&finite(r.at)&&r.at<=issuedAt).sort((a,b)=>a.at-b.at);
  const last=data.at(-1);
  if(!last||issuedAt-last.at>maxGapMs)return unknown("stale-or-missing-observation");
  const stockState=state(last,load);
  if(stockState==="unknown")return unknown("ambiguous-current-stock");
  const cap=windows(data,{load,issuedAt,maxGapMs});
  const zero=windows(data,{load:1,issuedAt,maxGapMs});
  const sample=(a,kind)=>a.filter(c=>c.state===kind).slice(-lookback);
  const available=sample(cap,"available"),delays=sample(zero,"insufficient");
  const stats=summarize(cap,{issuedAt,flightMs:Math.max(1,arrivalAt-issuedAt),purchaseMs,minSamples});
  const result={status:"watch-only",classification:stats.classification,assessment:"unknown",calibrated:false,stockState,samples:{available:available.length,zeroDelay:delays.length},observedAt:last.at,purchaseThrough:latestArrivalAt+purchaseMs};
  const anchor=(threshold,kind)=>{
   for(let i=data.length-1;i>0;i--){
    const a=data[i-1],b=data[i];
    if(b.at-a.at>maxGapMs||b.at<=a.at||state(a,threshold)==="unknown"||state(b,threshold)==="unknown")return null;
    if(state(a,threshold)!==state(b,threshold))return state(b,threshold)===kind?{lower:a.at,upper:b.at}:null;
   }
   return null;
  };
  if(available.length<minSamples)return {...result,reason:"insufficient-availability-history"};
  const duration={lower:median(available.map(c=>c.durationLower)),upper:median(available.map(c=>c.durationUpper))};
  if(stockState==="available"){
   const a=anchor(load,"available");if(!a)return {...result,reason:"unknown-current-cycle-start"};
   const end={lower:a.lower+duration.lower,upper:a.upper+duration.upper};
   return {...result,window:{startLower:a.lower,startUpper:a.upper,endLower:end.lower,endUpper:end.upper},assessment:result.purchaseThrough<=end.lower?"within-typical-current-window":arrivalAt>end.upper?"beyond-typical-current-window":"overlaps-typical-cutoff"};
  }
  if(last.max!==0)return {...result,reason:"below-load-not-confirmed-zero"};
  const a=anchor(1,"insufficient");if(!a||delays.length<minSamples)return {...result,reason:"insufficient-zero-delay-evidence"};
  const restock={lower:a.lower+median(delays.map(c=>c.durationLower)),upper:a.upper+median(delays.map(c=>c.durationUpper))};
  if(restock.upper<issuedAt)return {...result,reason:"typical-restock-window-already-passed"};
  // Zero-to-positive is not necessarily zero-to-full-load. Thus this is a
  // watch window only, even when nominal duration covers arrival.
  const end={lower:restock.lower+duration.lower,upper:restock.upper+duration.upper};
  const assessment=arrivalAt>=restock.upper&&result.purchaseThrough<=end.lower?"within-typical-post-restock-window":arrivalAt<=end.upper&&result.purchaseThrough>=restock.lower?"overlaps-typical-restock-window":"outside-typical-restock-window";
  return {...result,assessment,window:{startLower:restock.lower,startUpper:restock.upper,endLower:end.lower,endUpper:end.upper},reason:"zero-to-positive-not-confirmed-full-load"};
 }
 return {reconcile,state,windows,summarize,arrival};
})();
if(typeof module!=="undefined")module.exports=tornTravelForecast;
