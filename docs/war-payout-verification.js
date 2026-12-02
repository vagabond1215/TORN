"use strict";
const tornWarPayoutVerification=(()=>{
 const M=tornWarPayoutEvidence;
 let scope=null,known=new Map(),busy=false,next=0,requested=null,watch=null,error="",epoch=0,blocked=new Set();
 function access(){
  const a=tornGuideApi.factionAccess(),s=a.snapshot,k=!a.stale&&Number.isSafeInteger(s?.owner)&&Number.isSafeInteger(s?.faction)?JSON.stringify([s.owner,s.faction,s.connection]):null;
  if(k!==scope){scope=k;epoch++;known=new Map();busy=false;next=0;requested=watch=null;error="";blocked=new Set();}
  return k?s:null;
 }
 function note(rows){if(!access())return;for(const w of rows??[])if(Number.isSafeInteger(w.id)&&!w.local){const old=known.get(w.id);if(!(old?.end&&w.end===null))known.set(w.id,w);}}
 function state(w){const s=access();if(!s||!Number.isSafeInteger(w?.id)||!w.end)return {record:null,error:"",busy:false};try{return {record:M.load(localStorage,s,w),error,busy};}catch(e){return {record:null,error:String(e.message??e),busy};}}
 function notify(){window.dispatchEvent(new Event("torn-guide-payout-verification"));}
 function request(w,mode){if(!access()||!Number.isSafeInteger(w?.id)||!w.end)return;known.set(w.id,w);blocked.delete(w.id);requested={w,mode};next=0;notify();}
 function observe(w){if(!access())return;watch=w&&Number.isSafeInteger(w.id)&&w.end?w:null;}
 async function tick(){
  const s=access();if(!s||busy||document.visibilityState!=="visible"||!["#faction","#faction-management"].includes(location.hash)||Date.now()<next)return;
  try{const data=tornGuideApi.state?.data?.factionRankedWars;if(data)note(tornWarSettlement.history(data,s.faction,Date.now()/1000,true));}catch{}
  let job=requested;
  if(!job){const w=M.autoCandidate([...known.values()],Date.now());if(w&&!blocked.has(w.id)&&!state(w).record&&!state(w).error)job={w,mode:"auto"};}
  if(!job&&watch&&location.hash==="#faction-management"&&document.querySelector("[data-war-workspace]")&&!blocked.has(watch.id)){
   const r=state(watch).record;if(r&&Date.now()-r.checked>=60000)job={w:watch,mode:"check"};
  }
  if(!job)return;
  const token=epoch;busy=true;next=Date.now()+10000;error="";notify();
  try{
   const data=await tornGuideApi.warSettlementRead({kind:"payoutBalance",faction:s.faction});
   if(token!==epoch||!access()||token!==epoch)return;
   M.save(localStorage,s,job.w,M.snapshot(data,Date.now()),job.mode);
   if(requested===job)requested=null;next=Date.now()+60000;
  }catch(e){if(token===epoch){error=String(e.message??e);if(!e.warWait){blocked.add(job.w.id);if(requested===job)requested=null;next=Date.now()+60000;}}}
  finally{if(token===epoch){busy=false;notify();}}
 }
 return {note,state,request,observe,tick};
})();
