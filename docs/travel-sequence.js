/* Pure proposal sequencing; candidates must be evaluated for their exact start time. */
const tornTravelSequence=(()=>{
 const S=typeof module!=="undefined"?require("./travel-strategy.js"):tornTravelStrategy;
 const finite=Number.isFinite;
 function plan({settings,window,candidates=[],commitments=[]}={}){
  const empty={status:"unknown",plans:[],choice:null};
  if(!Array.isArray(commitments)||!Array.isArray(candidates)||!window||!finite(window.now))return empty;
  if(commitments.some(c=>!c||!finite(c.start)||!finite(c.end)||c.end<=c.start))return empty;
  const base=S.decide({settings,window,candidates});
  if(base.status==="unknown")return empty;
  const usable=base.assessments.filter(a=>a.eligible&&typeof a.candidate.id==="string"&&a.candidate.id.length>0&&!commitments.some(c=>a.candidate.start<c.end&&a.candidate.end>c.start)).map(a=>a.candidate);
  const plans=[];
  const add=steps=>{const travel=steps.find(c=>c.kind==="travel"),racing=steps.find(c=>c.kind==="racing");
   plans.push({steps,start:steps[0].start,end:steps.at(-1).end,travel,racing,requiresRecheck:steps.length>1||steps[0].start>window.now});};
  for(const a of usable){add([a]);for(const b of usable){
   if(a.kind===b.kind||a.id===b.id||a.end>b.start)continue;
   // No assumed earnings from the first activity or double use of available cash.
   if(!finite(a.cash??0)||!finite(b.cash??0)|| (a.cash??0)+(b.cash??0)>settings.availableCash)continue;
   add([a,b]);
  }}
  const preferred=settings.balance==="adaptive"?(settings.priority==="racing"?"racing":"travel"):settings.balance;
  const profit=["max-profit","balanced-profit","stable-income"].includes(settings.objective);
  const value=c=>!c? -Infinity:c.kind==="racing"?(finite(c.progress)?c.progress:0):profit?(settings.objective==="stable-income"?(finite(c.floorHourly)?c.floorHourly:-Infinity):c.hourly):settings.objective==="time-efficiency"?c.start-c.end:(finite(c.progress)?c.progress:0);
  const compare=(a,b)=>a===b?0:a>b?-1:1;
  // Preserve preferred activity value before preferring two activities over one.
  plans.sort((a,b)=>compare(value(a[preferred]),value(b[preferred]))||compare(a.steps.length,b.steps.length)||compare(value(a[preferred==="travel"?"racing":"travel"]),value(b[preferred==="travel"?"racing":"travel"]))||a.start-b.start||a.end-b.end||a.steps.map(c=>c.id).join("|").localeCompare(b.steps.map(c=>c.id).join("|")));
  const choice=plans[0]??null;
  return {status:choice?"proposal":"no-qualifying-opportunity",plans,choice,assessments:base.assessments};
 }
 return {plan};
})();
if(typeof module!=="undefined")module.exports=tornTravelSequence;
