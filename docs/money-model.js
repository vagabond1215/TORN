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
 // Market snapshots use official stock IDs, never holding balances or ticker aliases.
 const stockId=x=>Number.isSafeInteger(x)&&x>0;
 const positivePrice=x=>typeof x==="number"&&Number.isFinite(x)&&x>0&&x<=Number.MAX_SAFE_INTEGER;
 function stockSamples(payload,at){
  const list=payload?.stocks;
  if(stamp(at)===null||!Array.isArray(list)||list.length>128)return [];
  const ids=new Set(),out=[];
  for(const c of list){
   if(!stockId(c?.id)||ids.has(c.id))return [];
   ids.add(c.id);
   const price=[c.market?.price,c.current_price,c.price].find(positivePrice);
   if(price!==undefined)out.push({id:c.id,price,at});
  }
  return out;
 }
 function mergeStockPrices(old,added=[]){
  const map=new Map();
  for(const r of [...(Array.isArray(old)?old:[]),...(Array.isArray(added)?added:[])]){
   if(!stockId(r?.id)||!positivePrice(r.price)||stamp(r.at)===null)continue;
   const day=new Date(r.at).toISOString().slice(0,10),key=r.id+":"+day,prior=map.get(key);
   if(!prior||r.at>prior.at)map.set(key,{id:r.id,price:r.price,at:r.at,day});
  }
  const rows=[...map.values()].sort((a,b)=>b.at-a.at||a.id-b.id);
  if(!rows.length)return [];
  const cutoff=Date.parse(rows[0].day+"T00:00:00Z")-364*86400000;
  // Bound both time and stock identity count; keep newest actual observations.
  const ids=new Set();
  return rows.filter(r=>{if(Date.parse(r.day+"T00:00:00Z")<cutoff)return false;if(!ids.has(r.id)&&ids.size>=128)return false;ids.add(r.id);return true;});
 }
 function stockRisk(rows,id,days=90){
  const series=rows.filter(r=>r.id===id).sort((a,b)=>a.at-b.at);
  if(!series.length)return null;
  const end=series.at(-1),cutoff=Date.parse(end.day+"T00:00:00Z")-(days-1)*86400000;
  const s=series.filter(r=>Date.parse(r.day+"T00:00:00Z")>=cutoff),first=s[0],returns=[];
  let peak=first.price,drawdown=0;
  for(let i=0;i<s.length;i++){
   peak=Math.max(peak,s[i].price);drawdown=Math.max(drawdown,1-s[i].price/peak);
   if(i&&Date.parse(s[i].day)-Date.parse(s[i-1].day)===86400000)returns.push(100*(s[i].price/s[i-1].price-1));
  }
  const avg=returns.length?returns.reduce((a,b)=>a+b,0)/returns.length:null;
  const volatility=returns.length>=20?Math.sqrt(returns.reduce((n,r)=>n+(r-avg)**2,0)/(returns.length-1)):null;
  return {first,last:end,observations:s.length,pairs:returns.length,span:1+Math.round((Date.parse(end.day)-Date.parse(first.day))/86400000),change:s.length>1?100*(end.price/first.price-1):null,drawdown:s.length>1?100*drawdown:null,volatility,series:s};
 }
 function concentration(holdings,catalog){
  if(!Array.isArray(holdings?.stocks)||!Array.isArray(catalog?.stocks))return null;
  const quotes=new Map(),seen=new Set(),positions=[];
  for(const c of catalog.stocks){if(!stockId(c?.id)||quotes.has(c.id))return null;quotes.set(c.id,c);}
  for(const h of holdings.stocks){
   if(!stockId(h?.id)||seen.has(h.id)||money(h.shares)===null)return null;seen.add(h.id);
   if(h.shares===0)continue;
   const c=quotes.get(h.id),price=[c?.market?.price,c?.current_price,c?.price].find(positivePrice);
   if(price===undefined)return null;
   const value=price*h.shares;if(!Number.isFinite(value)||value>Number.MAX_SAFE_INTEGER)return null;
   positions.push({id:h.id,ticker:typeof c.acronym==="string"?c.acronym:"#"+h.id,value});
  }
  const total=positions.reduce((n,r)=>n+r.value,0);if(!Number.isFinite(total)||total>Number.MAX_SAFE_INTEGER)return null;
  positions.sort((a,b)=>b.value-a.value||a.id-b.id);
  const weighted=positions.map(r=>({...r,weight:100*r.value/total}));
  const hhi=total?weighted.reduce((n,r)=>n+(r.weight/100)**2,0):null;
  return {total,positions:weighted,largest:weighted[0]?.weight??null,topThree:total?weighted.slice(0,3).reduce((n,r)=>n+r.weight,0):null,hhi,effective:hhi?1/hhi:null};
 }
 // Decision review: no spend approval from a cache, default budget, or forecast.
 function evidence(info,now,maxAge){
  if(!Number.isSafeInteger(now)||!Number.isFinite(maxAge)||maxAge<=0||!Number.isSafeInteger(info?.at)||info.at<=0||info.at>now)return "unknown";
  if(info.error||info.failure)return "failed";
  if(info.cached)return "cached";
  if(info.coverage==="partial"||info.coverage==="bounded")return "partial";
  return now-info.at>=maxAge?"stale":"recent";
 }
 function fundingReview(b,inputs,confirmed,walletEvidence,now){
  const complete=confirmed===true&&planKeys.every(k=>money(inputs?.[k])!==null);
  const p=complete?plan(b?.wallet,inputs):null,capacity=complete?deployable(b?.wallet,inputs):null;
  const immediate=complete&&money(b?.wallet)!==null&&p?.expenses!==null?signed(Math.max(0,inputs.reserve+p.expenses-b.wallet)):null;
  const actions=[];
  if(walletEvidence!=="recent")actions.push("refresh");
  if(!complete)actions.push("budget");
  if(immediate>0)actions.push("protect");
  if(p?.net<0)actions.push("deficit");
  if(b?.bankActive===true)actions.push(Number.isFinite(b.until)&&b.until<=now?"bank-collect":"bank-locked");
  else if(b?.bankActive!==false)actions.push("bank-unknown");
  if(!actions.length)actions.push("compare");
  return {complete,capacity,immediate,weeklyNet:p?.net??null,actions,available:walletEvidence==="recent"&&complete?capacity:null};
 }
 function rankStockReview(rows,{mode="yield",stress=10,capacity=null,priceRecent=false,holdingsRecent=false,itemRecent=false}={}){
  const candidates=[];
  for(const row of rows??[]){
   const o=stockOpportunity(row,stress,capacity);
   if(o.nextRoi===null||o.nextRoi<=0||mode==="cash"&&o.kind!=="cash"||mode==="stress"&&(o.down===null||o.down<=0))continue;
   const ready=priceRecent&&holdingsRecent&&row.shares!=null&&(o.kind!=="item"||itemRecent);
   const fundingState=!ready||capacity===null||o.shortfall===null?"unverified":o.shortfall>0?"gap":"fits";
   candidates.push({ticker:row.ticker,name:row.name,kind:o.kind,yield:o.nextRoi,down:o.down,additional:o.additional,shortfall:fundingState==="unverified"?null:o.shortfall,fundingState,proxy:row.shares==null,inputsRecent:ready});
  }
  return candidates.sort((a,b)=>b.yield-a.yield||String(a.ticker).localeCompare(String(b.ticker)));
 }
 return {balances,networth,plan,planKeys,sample,merge,change,bankQuote,deployable,funding,stockOpportunity,horizonPlan,historyWindow,historySeries,allocation,reinvest,passiveSavings,stockSamples,mergeStockPrices,stockRisk,concentration,evidence,fundingReview,rankStockReview};
})();
if(typeof module!=="undefined")module.exports=tornMoneyModel;
