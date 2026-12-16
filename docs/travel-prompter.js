/* Read-only preflight and rehab urgency. All times epoch ms, penalty in displayed percentage points.
 * Caller supplies verified projected natural decay in same units; never infer from timer alone. */
const tornTravelPrompter=(()=>{
 const n=Number.isFinite, nonnegative=v=>n(v)&&v>=0;
 function evaluate({now,trip,health,nextDrugAt,decay=[],decayComplete=false,resources,commitments=[],funding,rehabThreshold=3}={}){
  const blockers=[], reminders=[];
  const invalid=reason=>({status:"unknown",blockers:[reason],reminders:[],rehab:{urgency:"unknown"}});
  if(!n(now)||!trip||!n(trip.start)||!n(trip.end)||trip.start<now||trip.end<=trip.start||!Array.isArray(commitments)||!Array.isArray(decay)||!nonnegative(rehabThreshold))return invalid("invalid-input");
  let rehab={urgency:"unknown",reason:"missing-fresh-addiction-or-dose-evidence"};
  if(health?.fresh===true&&nonnegative(health.penalty)&&n(nextDrugAt)&&nextDrugAt>=now){
   if(health.penalty<rehabThreshold)rehab={urgency:"none",projectedPenalty:health.penalty};
   else {
    const relevant=decay.filter(d=>d&&n(d.at)&&d.at>now&&d.at<=nextDrugAt);
    const valid=decay.every(d=>d&&n(d.at))&&relevant.every(d=>d.verified===true&&nonnegative(d.points))&&new Set(relevant.map(d=>d.at)).size===relevant.length;
    if(decayComplete===true&&valid){
     const projectedPenalty=Math.max(0,health.penalty-relevant.reduce((a,d)=>a+d.points,0));
     rehab={urgency:projectedPenalty>=rehabThreshold?"high":"monitor",projectedPenalty,reason:projectedPenalty>=rehabThreshold?"natural-decay-insufficient-before-dose":"natural-decay-expected-sufficient"};
    }else rehab={urgency:"review",reason:"natural-decay-amount-or-coverage-unverified"};
   }
   rehab.beforeNextDose=trip.end<=nextDrugAt;
  }
  for(const key of ["energy","nerve"]){
   const v=resources?.[key];
   if(v?.fresh!==true||!nonnegative(v.amount))blockers.push(key+"-unknown");
   else if(v.amount>0)blockers.push("spend-"+key);
  }
  if(resources?.ocKnown!==true)blockers.push("oc-status-unknown");
  if(resources?.travelEligible!==true)blockers.push("travel-eligibility-unconfirmed");
  for(const c of commitments){
   if(!c||typeof c.kind!=="string"||!n(c.at)){blockers.push("commitment-unknown");continue;}
   const until=c.end??c.at;
   if(!n(until)||until<c.at){blockers.push("commitment-unknown");continue;}
   if(until<now||c.at>trip.end)continue;
   const overlap=c.at<=trip.end&&until>=trip.start;
   if(!overlap)continue;
   if(c.kind==="oc"||c.protected===true)blockers.push("defer-"+c.kind);
   else reminders.push({kind:c.kind,at:c.at,reason:"due-before-return"});
  }
  // requiredCash includes fare + purchases + rehab where applicable; reserve is separate.
  if(funding?.fresh!==true||![funding.wallet,funding.requiredCash,funding.reserve].every(nonnegative))blockers.push("funding-unknown");
  else if(funding.wallet<funding.requiredCash+funding.reserve)blockers.push("insufficient-on-hand-funds");
  return {status:blockers.length?"defer":reminders.length?"review":"ready-for-review",blockers:[...new Set(blockers)],reminders,rehab};
 }
 return {evaluate};
})();
if(typeof module!=="undefined")module.exports=tornTravelPrompter;
