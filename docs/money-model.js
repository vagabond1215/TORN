"use strict";
// Observed game balances and manual planning. Never infer cash transactions.
const tornMoneyModel=(()=>{
 const money=v=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0?v:null;
 const signed=v=>typeof v==="number"&&Number.isSafeInteger(v)?v:null;
 const stamp=v=>Number.isSafeInteger(v)&&v>=Date.UTC(2004,0,1)&&v<=8640000000000000?v:null;
 const fields=["wallet","points","city","cayman","vault","networth"];
 const planKeys=["income","training","war","other","reserve"];
 function balances(payload){
  const p=payload?.money??payload;
  if(!p||typeof p!=="object"||Array.isArray(p))return {wallet:null,points:null,city:null,cayman:null,vault:null,profit:null,until:null,bankActive:null};
  const b=p.city_bank,active=b!==null&&typeof b==="object"&&!Array.isArray(b);
  return {wallet:money(p.wallet),points:money(p.points),city:b===null?0:active?money(b.amount):null,cayman:money(p.cayman_bank?.amount??p.cayman_bank),vault:money(p.vault?.amount??p.vault),profit:active?money(b.profit):null,until:active&&Number.isSafeInteger(b.until)&&b.until>0?stamp(b.until*1000):null,bankActive:b===null?false:active&&money(b.amount)!==null?true:null};
 }
 const networth=p=>signed((p?.networth??p)?.total);
 function plan(wallet,inputs={}){
  const v=Object.fromEntries(planKeys.map(k=>[k,money(inputs[k])]));
  const expenses=planKeys.every(k=>v[k]!==null)?signed(v.training+v.war+v.other):null;
  const net=expenses===null?null:signed(v.income-expenses),after=net===null||money(wallet)===null?null:signed(wallet+net);
  return {expenses,net,after,available:after===null?null:signed(Math.max(0,after-v.reserve)),shortfall:after===null?null:signed(Math.max(0,v.reserve-after))};
 }
 // Each saved field carries its own observation time. Unknown values cannot
 // replace known values; multiple tabs merge inside the existing transaction.
 function sample(data,at){
  const b=balances(data?.money),n=networth(data?.networth),out=[];
  for(const k of fields){
   const value=k==="networth"?n:b[k],t=stamp(k==="networth"?at?.networth:at?.money);
   if(value!==null&&value!==undefined&&t!==null)out.push({field:k,value,at:t});
  }
  return out;
 }
 function merge(rows,added=[]){
  const days=new Map();
  function accept(k,v,t){
   if(!fields.includes(k)||stamp(t)===null||(k==="networth"?signed(v):money(v))===null)return;
   const day=new Date(t).toISOString().slice(0,10),r=days.get(day)??{day,values:{}},old=r.values[k];
   if(!old||old.at<t)r.values[k]={value:v,at:t};
   days.set(day,r);
  }
  for(const r of Array.isArray(rows)?rows:[])for(const k of fields){const x=r?.values?.[k];if(x&&typeof x==="object")accept(k,x.value,x.at);}
  for(const x of Array.isArray(added)?added:[])accept(x?.field,x?.value,x?.at);
  return [...days.values()].sort((a,b)=>b.day.localeCompare(a.day));
 }
 function change(rows,field){
  const known=(rows??[]).filter(x=>x.values?.[field]);if(known.length<2)return null;
  const last=known[0].values[field],first=known.at(-1).values[field];
  const delta=signed(last.value-first.value);
  return delta===null?null:{delta,first:first.at,last:last.at};
 }
 return {balances,networth,plan,planKeys,sample,merge,change};
})();
if(typeof module!=="undefined")module.exports=tornMoneyModel;
