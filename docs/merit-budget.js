"use strict";
const tornMeritBudget=(()=>{
 const level=v=>Number.isSafeInteger(v)&&v>=0&&v<=10?v:null;
 const id=v=>Number.isSafeInteger(v)&&v>0?String(v):typeof v==="string"&&/^[1-9]\d{0,14}$/.test(v)?v:null;
 function cost(from,to){return level(from)===null||level(to)===null||to<from?null:(to*(to+1)-from*(from+1))/2;}
 function current(upgrades){
  if(!Array.isArray(upgrades))return null;
  const map=new Map();
  for(const r of upgrades){const k=id(r?.id),n=level(r?.level);if(k===null||n===null||map.has(k))return null;map.set(k,n);}
  return map;
 }
 function targets(input){const out={};for(const [k,v] of Object.entries(input&&typeof input==="object"&&!Array.isArray(input)?input:{}))if(id(k)&&level(v)!==null)out[k]=v;return out;}
 function plan(catalog,merits,desired){
  const known=current(merits?.upgrades),a=merits?.available??merits?.unspent??merits?.merits_available,available=Number.isSafeInteger(a)&&a>=0?a:null;
  const saved=targets(desired),seen=new Set(),rows=[];
  for(const c of Array.isArray(catalog)?catalog:[]){
   const k=id(c?.id);if(!k||seen.has(k)||typeof c.name!=="string"||!c.name.trim())continue;
   seen.add(k);const from=known===null?null:known.get(k)??0,target=saved[k]??null;
   rows.push({id:k,name:c.name,current:from,target,cost:target===null?0:from===null?null:cost(from,Math.max(from,target))});
  }
  const unresolved=Object.keys(saved).filter(k=>!seen.has(k)),planned=rows.filter(x=>x.target!==null);
  const total=!unresolved.length&&planned.every(x=>x.cost!==null)?planned.reduce((s,x)=>s+x.cost,0):null;
  return {rows,available,total,remaining:total!==null&&available!==null?available-total:null,unresolved};
 }
 return {cost,current,targets,plan};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=tornMeritBudget;
