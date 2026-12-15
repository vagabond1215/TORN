/* Read-only travel opportunity composition. Forecasts are experimental, never actionable. */
const tornTravelOpportunities=(()=>{
 const M=typeof module!=="undefined"?require("./travel-model.js"):tornTravelModel;
 const F=typeof module!=="undefined"?require("./travel-forecast.js"):tornTravelForecast;
 const int=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
 function evaluate({now,departureAt=now,country,mode,profile,window,settings,markets=[]}={}){
  const reject=reason=>({status:"unavailable",reason,items:[],opportunities:[]});
  if(!int(now,1)||!int(departureAt,now)||!profile||!window||!settings||!Array.isArray(markets))return reject("invalid-input");
  if(window.known!==true||window.blocked!==false)return reject("protected-window-unresolved");
  if(!int(settings.availableCash)||!int(settings.graceSeconds)||!int(settings.minFallbackNet)||!int(settings.minNet)||!int(settings.minHourly))return reject("invalid-settings");
  if(window.hardDeadline!==null&&!int(window.hardDeadline,1)||window.softDeadline!==null&&!int(window.softDeadline,1))return reject("invalid-deadline");
  const deadline=Math.min(window.hardDeadline??Infinity,window.softDeadline===null?Infinity:window.softDeadline+settings.graceSeconds*1000);
  const route=M.route(country,mode,profile);if(!route)return reject("route-ineligible");
  const trip=M.itinerary(route,departureAt,{purchaseSeconds:15,deadline:Number.isFinite(deadline)?deadline:null});
  if(!trip)return reject("return-deadline");
  const items=[],rejections=[],seen=new Set();
  for(const x of markets){
   const key=x?.marketKey,reason=s=>rejections.push({marketKey:key??null,reason:s});
   if(!x||x.country!==country||!int(x.itemId,1)||key!==country+":"+x.itemId||seen.has(key)){reason("invalid-market");continue;}seen.add(key);
   if(x.active!==true||!int(x.sourceTimestamp,1)||x.sourceTimestamp>now||now-x.sourceTimestamp>300000||!int(x.stock)){reason("stale-or-inactive");continue;}
   if(!int(x.quoteAt,1)||x.quoteAt>now||now-x.quoteAt>300000){reason("quote-stale-or-missing");continue;}
   const cap=M.capacityAt(mode,x.category,profile,trip.purchaseAt);
   if(!cap.known||cap.slots<1){reason("capacity-unresolved");continue;}
   const econ=M.economics({capacity:cap.slots,unitPrice:x.foreignPrice,resalePrice:x.resalePrice,fare:route.fare,flightSeconds:trip.flightSeconds,elapsedSeconds:trip.elapsedSeconds,taxBps:settings.taxBps??500});
   if(!econ||econ.cash>settings.availableCash){reason("economics-or-cash");continue;}
   const rows=F.reconcile(x.history,{issuedAt:now});
   const forecast=F.arrival(rows,{load:cap.slots,issuedAt:now,arrivalAt:trip.arrivalAt,latestArrivalAt:trip.latestArrivalAt});
   items.push({marketKey:key,itemId:x.itemId,category:x.category,currentStock:x.stock,sourceTimestamp:x.sourceTimestamp,quoteAt:x.quoteAt,economics:econ,forecast});
  }
  const typical=x=>["within-typical-current-window","within-typical-post-restock-window"].includes(x.forecast.assessment);
  const stable=x=>x.forecast.classification==="long"&&typical(x);
  const sorted=[...items].sort((a,b)=>b.economics.profitPerElapsedHour-a.economics.profitPerElapsedHour||a.itemId-b.itemId);
  const opportunities=[];
  for(const item of sorted){
   if(item.economics.net<settings.minNet||item.economics.profitPerElapsedHour<settings.minHourly)continue;
   const speculative=item.forecast.classification==="short";
   if(!stable(item)&&!(speculative&&["overlaps-typical-restock-window","within-typical-post-restock-window","within-typical-current-window","overlaps-typical-cutoff"].includes(item.forecast.assessment)))continue;
   const fallback=sorted.find(f=>f.marketKey!==item.marketKey&&stable(f)&&f.economics.net>=settings.minFallbackNet&&f.economics.net>=settings.minNet&&f.economics.profitPerElapsedHour>=settings.minHourly)??null;
   if(speculative&&!fallback)continue;
   opportunities.push({kind:"travel",id:country+":"+mode+":"+item.itemId+":"+departureAt,start:departureAt,end:trip.returnBy,eligible:true,evidence:"watch-only",calibrated:false,speculative,primary:item,fallback,fallbackViable:false,cash:Math.max(item.economics.cash,fallback?.economics.cash??0),net:item.economics.net,hourly:item.economics.profitPerElapsedHour,fallbackNet:fallback?.economics.net??null,primaryChance:null,combinedChance:null,reason:"experimental-forecast-not-actionable"});
  }
  return {status:"watch-only",route,trip,items,opportunities,rejections};
 }
 return {evaluate};
})();
if(typeof module!=="undefined")module.exports=tornTravelOpportunities;
