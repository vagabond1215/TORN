"use strict";
// Daily complete base-stat snapshots; no projected or effective stats.
const tornStatHistory=(()=>{
 const names=Object.freeze(["strength","defense","speed","dexterity"]);
 const number=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=Number.MAX_SAFE_INTEGER?v:null;
 const time=v=>Number.isSafeInteger(v)&&v>=Date.UTC(2004,0,1)&&v<=8640000000000000?v:null;
 function sample(p,at){
  const raw=p?.battlestats;
  if(!raw||time(at)===null)return null;
  const values=Object.fromEntries(names.map(k=>[k,number(typeof raw[k]==="object"?raw[k]?.value:raw[k])]));
  return names.every(k=>values[k]!==null)?{at,values}:null;
 }
 function normalize(x){
  if(!x||time(x.at)===null||!x.values)return null;
  const values=Object.fromEntries(names.map(k=>[k,number(x.values[k])]));
  return names.every(k=>values[k]!==null)?{at:x.at,values}:null;
 }
 function merge(prior,added=[]){
  const map=new Map();
  for(const x of [...(Array.isArray(prior)?prior:[]),...(Array.isArray(added)?added:[])]){
   const r=normalize(x);if(!r)continue;
   const day=new Date(r.at).toISOString().slice(0,10),old=map.get(day);
   if(!old||old.at<r.at)map.set(day,r);
  }
  return [...map.values()].sort((a,b)=>b.at-a.at);
 }
 const total=r=>{if(!r)return null;const n=names.reduce((a,k)=>a+r.values[k],0);return n<=Number.MAX_SAFE_INTEGER?n:null;};
 function change(rows,days=null){
  const last=rows?.[0];if(!last)return null;
  const first=days===null?rows.at(-1):rows.find(r=>r.at<=last.at-days*86400000);
  if(!first||first===last)return null;
  return {from:first.at,to:last.at,values:Object.fromEntries(names.map(k=>[k,last.values[k]-first.values[k]])),total:total(last)!==null&&total(first)!==null?total(last)-total(first):null};
 }
 return {names,sample,merge,total,change};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=tornStatHistory;
