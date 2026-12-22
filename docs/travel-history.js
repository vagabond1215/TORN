"use strict";
// Compact per-market reducer: source timestamps are evidence; no network/storage.
const tornTravelHistory=(()=>{
 const C=typeof tornTravelConfig!=="undefined"?tornTravelConfig:require("./travel-config.js");
 const MAX_GAP=300000,MAX_CYCLES=32,MAX_MONTHS=24,M=60000;
 const slots=Object.freeze(Array.from({length:99},(_,i)=>i+1));
 const edges=Object.freeze([5,10,15,30,45,60,90,120,180,240,360,480,720,1440,2880].map(x=>x*M));
 const valid=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
 const clone=x=>JSON.parse(JSON.stringify(x)),month=t=>new Date(t).toISOString().slice(0,7);
 const stats=()=>({count:0,sum:0,min:null,max:null,histogram:Array(edges.length+1).fill(0)});
 function add(s,n){if(!valid(n))return;s.count++;s.sum+=n;s.min=s.min===null?n:Math.min(s.min,n);s.max=s.max===null?n:Math.max(s.max,n);const i=edges.findIndex(x=>n<=x);s.histogram[i<0?edges.length:i]++;}
 function create(marketKey){if(typeof marketKey!=="string"||!/^[a-z_]+:[1-9]\d*$/.test(marketKey))throw TypeError("Invalid market key");return {schemaVersion:1,marketKey,last:null,broken:false,zero:null,active:null,cycles:[],months:{},quality:{accepted:0,duplicate:0,conflict:0,stale:0,gap:0,providerSwitch:0,upward:0}};}
 function usable(x,key,now){return x&&x.active===true&&x.marketKey===key&&key===x.country+":"+x.itemId&&valid(x.itemId,1)&&valid(x.stock)&&valid(x.foreignPrice,1)&&C.providers.some(p=>p.id===x.source)&&valid(x.sourceTimestamp,1)&&valid(x.observedAt,1)&&x.sourceTimestamp<=x.observedAt&&x.observedAt<=now&&now-x.sourceTimestamp<=MAX_GAP;}
 function bucket(s,at){const k=month(at);return s.months[k]??(s.months[k]={price:{low:null,high:null,count:0,sum:0},coverageMs:0,cycles:0,restockLower:stats(),restockUpper:stats(),availabilityLower:stats(),availabilityUpper:stats(),priceBands:{},thresholds:{}});}
 function prune(s,at){const d=new Date(at);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-(MAX_MONTHS-1));const cutoff=month(d.getTime());for(const k of Object.keys(s.months))if(k<cutoff)delete s.months[k];if(s.cycles.length>MAX_CYCLES)s.cycles=s.cycles.slice(-MAX_CYCLES);}
 function price(s,x){const p=bucket(s,x.sourceTimestamp).price;p.low=p.low===null?x.foreignPrice:Math.min(p.low,x.foreignPrice);p.high=p.high===null?x.foreignPrice:Math.max(p.high,x.foreignPrice);p.count++;p.sum+=x.foreignPrice;}
 function coverage(s,from,to){let at=from;while(at<to){const d=new Date(at);d.setUTCDate(1);d.setUTCHours(0,0,0,0);d.setUTCMonth(d.getUTCMonth()+1);const end=Math.min(to,d.getTime());bucket(s,at).coverageMs+=end-at;at=end;}}
 const bounds=(a,b)=>({lower:Math.max(0,b.lower-a.upper),upper:Math.max(0,b.upper-a.lower)});
 function close(s,a,off){
  const c={start:a.start,end:off,restock:a.priorZero?bounds(a.priorZero,a.start):null,availability:bounds(a.start,off),initialObservedStock:a.initial,priceAtFirstStock:a.price,thresholds:a.crossings,source:a.source};
  s.cycles.push(c);const b=bucket(s,off.upper);b.cycles++;add(b.availabilityLower,c.availability.lower);add(b.availabilityUpper,c.availability.upper);
  if(c.restock){add(b.restockLower,c.restock.lower);add(b.restockUpper,c.restock.upper);}
  const band=String(Math.floor(Math.log2(c.priceAtFirstStock))),pb=b.priceBands[band]??(b.priceBands[band]={count:0,availabilityLower:stats(),availabilityUpper:stats()});pb.count++;add(pb.availabilityLower,c.availability.lower);add(pb.availabilityUpper,c.availability.upper);
  for(const [k,v] of Object.entries(c.thresholds)){const t=b.thresholds[k]??(b.thresholds[k]={lower:stats(),upper:stats()});add(t.lower,v.lower);add(t.upper,v.upper);}
 }
 function reduce(previous,x,now){
  if(!previous||previous.schemaVersion!==1||!valid(now,1))throw TypeError("Invalid reducer input");
  const s=clone(previous),last=s.last;
  if(!usable(x,s.marketKey,now)){s.quality.stale++;return s;}
  const next={stock:x.stock,price:x.foreignPrice,at:x.sourceTimestamp,source:x.source};
  if(last&&next.at<=last.at){if(next.at===last.at&&next.stock===last.stock&&next.price===last.price&&next.source===last.source){s.quality.duplicate++;return s;}s.quality.conflict++;s.active=null;s.zero=null;s.broken=true;return s;}
  const discontinuity=last&&(s.broken||next.at-last.at>MAX_GAP||next.source!==last.source);
  if(discontinuity){if(next.source!==last.source)s.quality.providerSwitch++;else if(next.at-last.at>MAX_GAP)s.quality.gap++;s.active=null;s.zero=null;}
  price(s,x);s.quality.accepted++;
  if(last&&!discontinuity){
   coverage(s,last.at,next.at);
   if(last.stock===0&&next.stock>0){s.active={start:{lower:last.at,upper:next.at},priorZero:s.zero,initial:next.stock,price:next.price,source:next.source,crossings:{}};s.zero=null;}
   else if(last.stock>0&&next.stock>last.stock){s.quality.upward++;s.active=null;s.zero=null;}
   else if(last.stock>0&&next.stock<=last.stock){
    if(s.active){const set=[...slots.map(n=>["qty:"+n,n]),...[.5,.25,.1].map(f=>["fraction:"+f,Math.ceil(s.active.initial*f)])];for(const [k,n] of set)if(!s.active.crossings[k]&&last.stock>=n&&next.stock<n)s.active.crossings[k]=bounds(s.active.start,{lower:last.at,upper:next.at});}
    if(next.stock===0){const off={lower:last.at,upper:next.at};if(s.active)close(s,s.active,off);s.active=null;s.zero=off;}
   }
  }
  s.last=next;s.broken=false;prune(s,next.at);return s;
 }
 const median=v=>{const a=v.slice().sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length?a.length%2?a[i]:(a[i-1]+a[i])/2:null;};
 function nextRestock(s,now){
  if(!s?.last||s.last.stock!==0||!s.zero||s.broken||now<s.last.at||now-s.last.at>MAX_GAP)return {status:"learning",reason:"No fresh, bounded sellout anchor"};
  const cycles=s.cycles.filter(x=>x.restock&&x.source===s.last.source).slice(-8),n=cycles.length;if(n<8)return {status:"learning",samples:n,reason:"Fewer than eight clean restock cycles"};
  const lower=s.zero.lower+median(cycles.map(x=>x.restock.lower)),upper=s.zero.upper+median(cycles.map(x=>x.restock.upper));if(upper<=now)return {status:"watch",samples:n,reason:"Historical median window already passed"};
  return {status:"watch",samples:n,medianBoundary:{lower,upper},reason:"Uncalibrated rolling median bounds, not a prediction interval"};
 }
 function arrivalEvidence(s,quantity,arrivalAt,now){
  if(!valid(quantity,1)||!valid(arrivalAt,now)||!s?.active||!s.last||s.broken||s.last.stock<quantity||now<s.last.at||now-s.last.at>MAX_GAP)return {status:"learning",reason:"No fresh observed full load/current-cycle anchor"};
  if(!slots.includes(quantity))return {status:"learning",reason:"Requested capacity has no matching retained threshold"};
  const key="qty:"+quantity,elapsedLow=s.last.at-s.active.start.upper,elapsedHigh=s.last.at-s.active.start.lower,arrivalLow=arrivalAt-s.active.start.upper,arrivalHigh=arrivalAt-s.active.start.lower;
  const known=s.cycles.filter(c=>c.source===s.last.source&&c.initialObservedStock>=quantity&&c.thresholds[key]).slice(-MAX_CYCLES),possible=known.filter(c=>c.thresholds[key].upper>=elapsedLow),atRisk=possible.filter(c=>c.thresholds[key].lower>elapsedHigh);
  const hits=atRisk.filter(c=>c.thresholds[key].lower>arrivalHigh).length,misses=atRisk.filter(c=>c.thresholds[key].upper<=arrivalLow).length;
  return {status:atRisk.length>=8?"watch":"learning",samples:atRisk.length,hits,misses,ambiguous:atRisk.length-hits-misses,ambiguousCondition:possible.length-atRisk.length,reason:"Historical current-cycle evidence only; no calibrated arrival probability"};
 }
 return {MAX_GAP,MAX_CYCLES,MAX_MONTHS,slots,durationEdges:edges,create,reduce,nextRestock,arrivalEvidence};
})();
if(typeof module!=="undefined")module.exports=tornTravelHistory;
