"use strict";
// Wallet readiness is advisory; other assets and withdrawal access are not assumed.
const tornOpportunityFunding=(()=>{
 const valid=n=>Number.isSafeInteger(n)&&n>=0;
 function assess(cost,context={},settings={}){
  const growth=(settings.priority==="focus"?context.focus:settings.priority)==="growth";
  const reserve=Math.max(valid(settings.reserve)?settings.reserve:0,growth&&valid(context.trainingReserve)?context.trainingReserve:0);
  const wallet=valid(context.wallet)?context.wallet:null,available=wallet===null?null:Math.max(0,wallet-reserve),shortfall=available===null?null:Math.max(0,cost-available);
  return {cost,reserve,wallet,available,shortfall,reserveUnverified:growth&&!valid(context.trainingReserve)};
 }
 function describe(f){if(!f)return "";const fmt=n=>n.toLocaleString("en-US");const text=f.shortfall===null?"Wallet not verified; arrange $"+fmt(f.cost)+" before acting.":f.shortfall>0?"Additional funds needed: $"+fmt(f.shortfall)+" (after protected reserve).":"Wallet covers estimated cost.";return text+(f.reserveUnverified?" Training reserve not verified.":"");}
 return {assess,describe};
})();
if(typeof module!=="undefined")module.exports=tornOpportunityFunding;
