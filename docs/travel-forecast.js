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
 return {reconcile,state,windows,summarize};
})();
if(typeof module!=="undefined")module.exports=tornTravelForecast;
