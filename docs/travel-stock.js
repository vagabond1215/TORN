"use strict";
// Provider parsing and bounded read-only foreground refresh. No automatic polling.
// Source timestamps are seconds in provider payloads; normalized timestamps are ms.
const tornTravelStock=(()=>{
 const C=typeof tornTravelConfig!=="undefined"?tornTravelConfig:require("./travel-config.js");
 const valid=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
 const MAX_AGE=300000,MIN_POLL=60000;
 function normalize(payload,provider,now){
  if(!C.providers.some(p=>p.id===provider)||!valid(now,1))return {provider,countries:{},issues:["Invalid provider or clock"]};
  const countries={},issues=[];
  for(const c of C.countries){const code=c.providerCodes[provider],v=payload?.stocks?.[code];if(!v||!valid(v.update,1)||!Array.isArray(v.stocks)||!valid(v.update*1000,1)){countries[c.id]={status:"missing",rows:[]};continue;}
   const at=v.update*1000,age=now-at;if(age<0||age>MAX_AGE){countries[c.id]={status:age<0?"future":"stale",sourceTimestamp:at,rows:[]};continue;}
   const rows=[],seen=new Set(),bad=new Set();let partial=false;
   for(const item of v.stocks){if(!valid(item?.id,1)||!valid(item.quantity)||!valid(item.cost,1)){partial=true;continue;}
    if(seen.has(item.id)){bad.add(item.id);partial=true;continue;}seen.add(item.id);
    const key=c.id+":"+item.id,override=C.marketOverrides[key];rows.push({schemaVersion:1,marketKey:key,country:c.id,itemId:item.id,stock:item.quantity,foreignPrice:item.cost,source:provider,sourceTimestamp:at,observedAt:now,active:override?.active!==false});
   }
   if(partial)issues.push(c.id+": malformed or duplicate rows");
   countries[c.id]={status:partial?"partial":"fresh",sourceTimestamp:at,rows:rows.filter(x=>!bad.has(x.itemId))};
  }
  return {provider,countries,issues};
 }
 // Primary/fallback is country-scoped. Never interpret a missing row as zero stock.
 function select(primary,fallback,now){
  const countries={},rows=[];
  for(const c of C.countries){const fresh=x=>x&&x.status==="fresh"&&valid(x.sourceTimestamp,1)&&now>=x.sourceTimestamp&&now-x.sourceTimestamp<=MAX_AGE;
   const p=primary?.countries?.[c.id],f=fallback?.countries?.[c.id],chosen=fresh(p)?p:fresh(f)?f:null;
   countries[c.id]=chosen?{status:"fresh",source:chosen.rows[0]?.source??(chosen===p?primary.provider:fallback.provider),sourceTimestamp:chosen.sourceTimestamp}:{status:"unavailable"};
   if(chosen)rows.push(...chosen.rows);
  }
  return {at:now,countries,rows};
 }
 // Caller supplies fetch implementation. One global in-flight refresh, per-provider
 // minimum attempt interval, cached fallback, no keys, credentials, timers or retry loop.
 function createReader(fetcher,clock=()=>Date.now()){
  if(typeof fetcher!=="function")throw TypeError("fetcher required");
  const cache={},attempts={},errors={};let pending=null;
  async function read(id,now){const p=C.providers.find(x=>x.id===id);if(attempts[id]!==undefined&&now-attempts[id]<Math.max(MIN_POLL,p.minimumPollSeconds*1000))return cache[id]??null;
   attempts[id]=now;try{const response=await fetcher(p.endpoint,{method:"GET",credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});if(!response?.ok)throw Error("HTTP failure");const raw=await response.json();cache[id]=normalize(raw,id,clock());delete errors[id];}catch{errors[id]="Provider unavailable";}return cache[id]??null;}
  function refresh(){if(pending)return pending;pending=(async()=>{const p=await read("prometheus",clock());let now=clock(),chosen=select(p,cache.yata,now);if(Object.values(chosen.countries).some(x=>x.status!=="fresh")){const f=await read("yata",now);now=clock();chosen=select(p,f,now);}return {...chosen,errors:{...errors}};})().finally(()=>{pending=null;});return pending;}
  return {refresh};
 }
 return {MAX_AGE,MIN_POLL,normalize,select,createReader};
})();
if(typeof module!=="undefined")module.exports=tornTravelStock;
