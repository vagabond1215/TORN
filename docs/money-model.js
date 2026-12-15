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
 // Manual game-finance scenarios; no assumed live rates or transactions.
 const finite=v=>typeof v==="number"&&Number.isFinite(v)?v:null;
 function bankQuote(principal,days,interest,fees=0){
  if(money(principal)===null||principal===0||!Number.isSafeInteger(days)||days<1||days>3650||finite(interest)===null||interest<0||interest>1000||money(fees)===null)return null;
  const gross=principal*interest/100,net=gross-fees,roi=net/principal*100,annual=roi*365/days;
  return [gross,net,roi,annual,principal+net].every(Number.isFinite)?{principal,days,interest,fees,gross,net,roi,annual,maturity:principal+net}:null;
 }
 function deployable(wallet,inputs={}){
  const w=money(wallet),r=money(inputs.reserve),t=money(inputs.training),war=money(inputs.war),o=money(inputs.other);
  if([w,r,t,war,o].some(x=>x===null))return null;
  const held=signed(r+t+war+o);return held===null?null:Math.max(0,w-held);
 }
 const funding=(cost,capacity)=>finite(cost)!==null&&cost>=0&&money(capacity)!==null?Math.max(0,Math.ceil(cost)-capacity):null;
 function stockOpportunity(row,stress=10,capacity=null){
  const price=finite(row?.price),block=finite(row?.blockCost),payout=finite(row?.payout),freq=finite(row?.freq),tier=Number.isSafeInteger(row?.tier)&&row.tier>=0&&row.tier<53?row.tier:null;
  const eligible=row?.passive===false&&block!==null&&block>0&&price!==null&&price>0&&payout!==null&&payout>=0&&freq!==null&&freq>0&&["cash","item"].includes(row.payoutKind);
  const yearly=eligible?payout*365/freq:null,firstRoi=yearly===null?null:yearly/block*100,full=tier!==null&&block!==null&&block>0?block*2**tier:null;
  const nextRoi=yearly!==null&&full!==null&&Number.isFinite(full)&&full>0?yearly/full*100:null;
  const validStress=finite(stress)!==null&&stress>=0&&stress<=100,additional=finite(row?.nextCost)!==null&&row.nextCost>=0?row.nextCost:null;
  return {firstRoi,nextRoi,full:row?.passive&&row?.active?null:full,yearly,additional,shortfall:funding(additional,capacity),down:nextRoi!==null&&validStress?nextRoi-stress:null,up:nextRoi!==null&&validStress?nextRoi+stress:null,kind:row?.passive?"passive":eligible?row.payoutKind:"unpriced"};
 }
 function horizonPlan(wallet,inputs,weeks){
  if(!Number.isSafeInteger(weeks)||weeks<1||weeks>52)return null;
  const p=plan(wallet,inputs);if(p.net===null||money(wallet)===null||money(inputs.reserve)===null)return null;
  const ending=signed(wallet+weeks*p.net);if(ending===null)return null;
  return {weeks,ending,available:Math.max(0,ending-inputs.reserve),shortfall:Math.max(0,inputs.reserve-ending)};
 }
 // Historical balance observations, not market price returns or income.
 function historyWindow(rows,days=0){
  const sorted=merge(rows),end=sorted[0]?.day;
  if(!end||!Number.isSafeInteger(days)||days<=0)return sorted;
  const cutoff=Date.parse(end+"T00:00:00Z")-(days-1)*86400000;
  return sorted.filter(r=>Date.parse(r.day+"T00:00:00Z")>=cutoff);
 }
 function historySeries(rows,field){
  if(!fields.includes(field))return [];
  return merge(rows).reverse().flatMap(r=>r.values[field]?[{day:r.day,at:r.values[field].at,value:r.values[field].value}]:[]);
 }
 function allocation(capacity,bank,stockCosts,other=0){
  if(money(other)===null||!Array.isArray(stockCosts))return null;
  const bankCost=bank===null?0:bank&&money(bank.principal)!==null&&money(bank.fees)!==null?signed(bank.principal+bank.fees):null;
  const costs=stockCosts.map(c=>finite(c)!==null&&c>=0?signed(Math.ceil(c)):null);
  const stocks=costs.every(x=>x!==null)?signed(costs.reduce((n,x)=>n+x,0)):null;
  const required=bankCost===null||stocks===null?null:signed(bankCost+stocks+other);
  const available=money(capacity);
  return {bankCost,stocks,other,required,remaining:required===null||available===null?null:signed(available-required),shortfall:required===null||available===null?null:Math.max(0,required-available)};
 }
 // Explicit constant-rate reinvestment illustration; only complete terms accrue.
 function reinvest(quote,horizon=365){
  if(!quote||!Number.isSafeInteger(horizon)||horizon<1||horizon>3650)return null;
  const q=bankQuote(quote.principal,quote.days,quote.interest,quote.fees);
  if(!q)return null;
  const cycles=Math.floor(horizon/q.days);
  let end=q.principal;
  for(let i=0;i<cycles;i++){
   end=end*(1+q.interest/100)-q.fees;
   if(!Number.isFinite(end)||end<0||end>Number.MAX_SAFE_INTEGER)return null;
  }
  const simple=q.principal+cycles*q.net;
  if(!Number.isFinite(simple)||simple<0||simple>Number.MAX_SAFE_INTEGER)return null;
  return {cycles,days:cycles*q.days,idleDays:horizon-cycles*q.days,simple,compounded:end,extra:end-simple};
 }
 function passiveSavings(capital,annualSpend,discount){
  if(money(capital)===null||capital<=0||money(annualSpend)===null||finite(discount)===null||discount<0||discount>100)return null;
  const saved=annualSpend*discount/100;
  return {saved,yield:saved/capital*100,payback:saved>0?capital/saved:null};
 }
 return {balances,networth,plan,planKeys,sample,merge,change,bankQuote,deployable,funding,stockOpportunity,horizonPlan,historyWindow,historySeries,allocation,reinvest,passiveSavings};
})();
if(typeof module!=="undefined")module.exports=tornMoneyModel;
