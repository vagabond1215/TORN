"use strict";
// Project only documented fields; API response access, not role labels, determines visibility.
const tornJobCompany=(()=>{
 const id=x=>Number.isSafeInteger(x)&&x>0,integer=x=>Number.isSafeInteger(x)?x:null,nonneg=x=>Number.isSafeInteger(x)&&x>=0?x:null;
 const str=x=>typeof x==="string"?x.slice(0,240):null;
 const statsKeys=["manual_labor","intelligence","endurance"],effectKeys=["working_stats","settled_in","book","merits","director_education","management","wrong_gender","addiction","inactivity","total"];
 const fields=(x,keys,parse)=>Object.fromEntries(keys.map(k=>[k,parse(x?.[k])]));
 const job=p=>Object.hasOwn(p??{},"job")?p.job:p;
 function companyId(p){const j=job(p);return j?.type==="company"&&id(j.id)?j.id:null;}
 function profile(p,company){
  const x=p?.profile;if(!x||x.id!==company||!str(x.name)||!id(x.type?.id)||!str(x.type?.name))throw Error("Company profile does not match current employment.");
  return {id:x.id,name:str(x.name),type:{id:x.type.id,name:str(x.type.name)},rating:nonneg(x.rating),director:id(x.director?.id)?{id:x.director.id,name:str(x.director.name)}:null,employees:fields(x.employees,["hired","capacity"],nonneg),income:fields(x.income,["daily","weekly"],nonneg),customers:fields(x.customers,["daily","weekly"],nonneg),days_old:nonneg(x.days_old)};
 }
 function employees(p,owner,director){
  if(!Array.isArray(p?.employees)||p.employees.length===0||p._metadata?.links?.next)throw Error("Company roster incomplete or empty.");
  const seen=new Set(),rows=p.employees.map(x=>{
   if(!id(x?.id)||seen.has(x.id)||!str(x.name)||!str(x.position?.name))throw Error("Invalid or duplicate employee.");
   seen.add(x.id);
   const stats=x.stats&&typeof x.stats==="object"?fields(x.stats,statsKeys,nonneg):null;
   const effectiveness=x.effectiveness&&typeof x.effectiveness==="object"?fields(x.effectiveness,effectKeys,integer):null;
   return {id:x.id,name:str(x.name),position:str(x.position.name),days:nonneg(x.days_in_company),status:str(x.status?.state),activity:str(x.last_action?.status),lastAction:nonneg(x.last_action?.timestamp),stats,effectiveness,wage:nonneg(x.wage),value:nonneg(x.value),joined:nonneg(x.joined_at)};
  });
  if(!seen.has(owner)&&director!==owner)throw Error("Own membership not confirmed in company roster.");
  // Only expose director fields when ownership is independently confirmed.
  const extended=rows.some(x=>x.stats||x.effectiveness),full=extended&&director===owner&&rows.some(x=>x.wage!==null||x.joined!==null);
  return {access:full?"director":extended?"employee":"public",rows:rows.map(x=>full?x:{...x,wage:null,value:null,joined:null})};
 }
 function visible(record,verified=false){
  if(!record)return null;
  return {...record,access:verified?record.access:"public",rows:record.rows.map(x=>verified?x:{...x,stats:null,effectiveness:null,wage:null,value:null,joined:null})};
 }
 const total=x=>statsKeys.every(k=>nonneg(x?.[k])!==null)?statsKeys.reduce((n,k)=>n+x[k],0):null;
 function points(payload,typeId){const p=payload?.jobpoints??payload;const x=Array.isArray(p?.companies)?p.companies.find(x=>x?.company?.id===typeId):null;return nonneg(x?.points);}
 function snapshot(old,kind,value,at){
  if(!["profile","roster"].includes(kind)||!Number.isSafeInteger(at)||at<=0)throw Error("Invalid company observation.");
  const r=old?.version===1?old:{version:1};
  if((r[kind]?.at??0)>at)return r;
  return {...r,[kind]:{at,value}};
 }
 // Profile and roster are independently observed snapshots. Never mix
 // private fields into a newly restricted roster or silently fill a missing
 // employee from an old roster. Keep the most recent snapshot of each kind.
 function combineSnapshots(a,b){
  let out=a?.version===1?a:{version:1};
  if(b?.version!==1)return out;
  for(const kind of ["profile","roster"]){
   const item=b[kind];
   if(item?.value&&Number.isSafeInteger(item.at)&&item.at>0)out=snapshot(out,kind,item.value,item.at);
  }
  return out;
 }
 function mergeWorkHistory(old,added=[]){
  const byDay=new Map();
  for(const x of [...(Array.isArray(old)?old:[]),...(Array.isArray(added)?added:[])]){
   const values=fields(x,statsKeys,nonneg),at=x?.at;
   if(total(values)===null||!Number.isSafeInteger(at)||at<=0)continue;
   const day=Math.floor(at/86400000);
   if((byDay.get(day)?.at??0)<=at)byDay.set(day,{at,...values});
  }
  return [...byDay.values()].sort((a,b)=>a.at-b.at);
 }
 function workHistory(old,p,at){
  const w=p?.workstats??p,values=fields(w,statsKeys,nonneg);
  return mergeWorkHistory(old,[{at,...values}]);
 }
 function sortRows(rows,sort,desc=true,term=""){
  const get=x=>sort==="total"?total(x.stats):sort==="effect"?x.effectiveness?.total:statsKeys.includes(sort)?x.stats?.[sort]:x[sort];
  return rows.filter(x=>(x.name+" "+x.position+" "+x.id).toLowerCase().includes(term.toLowerCase())).sort((a,b)=>{
   const x=get(a),y=get(b);if(x==null||y==null)return x==null?(y==null?a.id-b.id:1):-1;
   return (desc?-1:1)*(typeof x==="number"&&typeof y==="number"?x-y:String(x).localeCompare(String(y)))||a.id-b.id;
  });
 }
 return {job,companyId,profile,employees,visible,total,points,snapshot,combineSnapshots,workHistory,mergeWorkHistory,sortRows,statsKeys,effectKeys};
})();
if(typeof module!=="undefined")module.exports=tornJobCompany;
