/* Standalone proposal-only activity arbitration. No DOM, storage, API or scheduler writes. */
const tornTravelStrategy=(()=>{
 const objectives=["max-profit","balanced-profit","stable-income","specific-item","event","collection","supplies","time-efficiency","custom"];
 const profitGoals=new Set(["max-profit","balanced-profit","stable-income"]);
 const finite=n=>typeof n==="number"&&Number.isFinite(n);
 const nonnegative=n=>finite(n)&&n>=0;
 const probability=n=>nonnegative(n)&&n<=1;
 function assess(c,s,w){
  const reasons=[];
  if(!c||!["travel","racing"].includes(c.kind))return {eligible:false,reasons:["invalid-candidate"]};
  if(!s.interests.includes(c.kind))reasons.push("not-interested");
  if(c.eligible!==true)reasons.push("eligibility-unconfirmed");
  if(!finite(c.start)||!finite(c.end)||c.start<w.now||c.end<=c.start)reasons.push("invalid-timing");
  if(w.blocked!==false||w.known!==true)reasons.push("protected-window-unknown-or-blocked");
  if(w.hardDeadline!==null&&(!finite(w.hardDeadline)||c.end>w.hardDeadline))reasons.push("hard-deadline");
  if(w.softDeadline!==null&&(!finite(w.softDeadline)||c.end>w.softDeadline+s.graceSeconds*1000))reasons.push("soft-deadline");
  if(c.kind==="travel"){
   if(!nonnegative(c.cash)||!nonnegative(s.availableCash)||c.cash>s.availableCash)reasons.push("cash");
   if(c.evidence!=="actionable")reasons.push("watch-only");
   if(c.speculative===true&&c.fallbackViable!==true)reasons.push("fallback-required");
   if(profitGoals.has(s.objective)){
    if(!finite(c.net)||c.net<s.minNet)reasons.push("trip-profit");
    if(!finite(c.hourly)||c.hourly<s.minHourly)reasons.push("hourly-profit");
    if(c.speculative===true&&(!finite(c.fallbackNet)||c.fallbackNet<s.minFallbackNet))reasons.push("fallback-profit");
   }else if(s.objective!=="custom"&&s.objective!=="time-efficiency"&&(!finite(c.progress)||c.progress<=0))reasons.push("objective-progress");
   for(const [threshold,field] of [[s.minPrimaryChance,"primaryChance"],[s.minCombinedChance,"combinedChance"]]){
    if(threshold!==null&&(c.calibrated!==true||!probability(c[field])||c[field]<threshold))reasons.push(field+"-threshold");
   }
   if(probability(c.primaryChance)&&probability(c.combinedChance)&&c.primaryChance>c.combinedChance)reasons.push("inconsistent-chances");
   if(s.risk==="low"&&c.speculative===true)reasons.push("low-risk-speculation");
  }
  return {eligible:reasons.length===0,reasons};
 }
 function decide({settings:s,window:w,candidates=[]}={}){
  if(!s||!w||!Array.isArray(candidates)||!Array.isArray(s.interests)||!objectives.includes(s.objective)||!["low","medium","high"].includes(s.risk)||!["adaptive","travel","racing"].includes(s.balance)||!nonnegative(s.graceSeconds)||!finite(w.now)||!["minNet","minHourly","minFallbackNet"].every(k=>nonnegative(s[k]))||!["minPrimaryChance","minCombinedChance"].every(k=>s[k]===null||probability(s[k])))return {status:"unknown",choice:null,assessments:[]};
  const assessments=candidates.map(c=>({candidate:c,...assess(c,s,w)}));
  const ready=assessments.filter(x=>x.eligible&&x.candidate.start===w.now).map(x=>x.candidate);
  const score=c=>c.kind==="racing"?(finite(c.progress)?c.progress:0):profitGoals.has(s.objective)?(s.objective==="stable-income"?(finite(c.floorHourly)?c.floorHourly:-Infinity):c.hourly):s.objective==="time-efficiency"?- (c.end-c.start):finite(c.progress)?c.progress:0;
  const best=kind=>ready.filter(c=>c.kind===kind).sort((a,b)=>{const d=score(b)-score(a);return (Number.isNaN(d)?0:d)||a.end-b.end||String(a.id).localeCompare(String(b.id));})[0]||null;
  const travel=best("travel"),racing=best("racing");
  const preference=s.balance==="adaptive"?(["travel","racing"].includes(s.priority)?s.priority:"travel"):s.balance;
  const choice=preference==="racing"?racing||travel:travel||racing;
  return {status:choice?"proposal":"no-qualifying-opportunity",choice,alternatives:{travel,racing},assessments,reason:choice?(preference===choice.kind?"preferred-qualifying-activity":"other-activity-not-qualifying"): "no-current-candidate"};
 }
 return {objectives,assess,decide};
})();
if(typeof module!=="undefined")module.exports=tornTravelStrategy;
