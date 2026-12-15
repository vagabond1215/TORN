"use strict";
// Read-only event preparation suggestions. Vendor prices are reference estimates,
// not live stock; no gameplay, transfers, purchases or consumption are automated.
// Sources: https://wiki.torn.com/wiki/Exotic_Flower_Set and /Plushie.
const tornEventActions=(()=>{
 const vendors={"Dahlia":["Mexico",300],"Orchid":["Hawaii",700],"African Violet":["South Africa",2000],"Cherry Blossom":["Japan",500],"Peony":["China",5000],"Ceibo Flower":["Argentina",500],"Edelweiss":["Switzerland",900],"Crocus":["Canada",600],"Heather":["United Kingdom",5000],"Tribulus Omanense":["United Arab Emirates",6000],"Banana Orchid":["Cayman Islands",4000],"Jaguar Plushie":["Mexico",10000],"Lion Plushie":["South Africa",400],"Panda Plushie":["China",400],"Monkey Plushie":["Argentina",400],"Chamois Plushie":["Switzerland",400],"Wolverine Plushie":["Canada",20],"Nessie Plushie":["United Kingdom",200],"Red Fox Plushie":["United Kingdom",1000],"Camel Plushie":["United Arab Emirates",14000],"Kitten Plushie":["Torn City",50],"Teddy Bear Plushie":["Torn City",30],"Sheep Plushie":["Torn City",25],"Stingray Plushie":["Cayman Islands",400]};
 const labels={love:"Love Juice",alcohol:"Alcohol",cannabis:"Cannabis",bags:"Empty Blood Bags",medical:"Medical items",beer:"Eligible beer",cans:"Energy drinks",xanax:"Xanax",candy:"Candy"};
 const whole=(n,max=1e12)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 const norm=v=>({priority:["focus","events","growth","money"].includes(v?.priority)?v.priority:"focus",capacity:whole(v?.capacity,43)?v.capacity:0,budget:whole(v?.budget)?v.budget:0,reserve:whole(v?.reserve)?v.reserve:0});
 function fresh(i,now,age=900000){return !!(Number.isSafeInteger(i?.at)&&i.at>0&&i.at<=now&&now-i.at<=age&&!i.error&&!i.failure);}
 function due(windows,C,now){return (Array.isArray(windows)?windows:[]).filter(w=>w.end>now&&w.start-C.lead(w.id)*86400000<=now).sort((a,b)=>a.start-b.start).slice(0,3);}
 function categories(windows,C,P,now=Date.now()){return [...new Set(due(windows,C,now).flatMap(w=>w.id==="museum"?["Flower","Plushie"]:(P.supplies[w.id]??[]).map(x=>x[1])))];}
 function stockCards(w,settings,prefs,state,info,P,M,now){const key=w.id+":"+new Date(w.start).getUTCFullYear(),plan=prefs?.eventPlans?.[key]?.targets??{};
  if(w.id==="museum"){const target=whole(prefs?.calculators?.museum?.target,1000)?prefs.calculators.museum.target:null;
   return Object.entries(M.sets).map(([kind,names])=>{const cat=kind==="flower"?"Flower":"Plushie",counts=M.observedSet(kind,state.inventory?.[cat],info("inventory:"+cat),now);
    return {kind,category:cat,label:cat==="Flower"?"Flowers":"Plushies",target,complete:counts!==null,sets:counts?Math.min(...names.map(n=>counts[n])):null,items:names.map(name=>({name,held:counts?.[name]??null,need:counts&&target!==null?Math.max(0,target-counts[name]):null}))};});
  }
  return (P.supplies[w.id]??[]).map(rule=>{const [id,cat,names]=rule,s=P.stock(state.inventory?.[cat],info("inventory:"+cat),rule,now),held=s.complete&&s.fresh?s.count:null,target=whole(plan[id],1000000)?plan[id]:null;
   return {kind:"supply",category:cat,label:labels[id]??cat,held,target,need:held!==null&&target!==null?Math.max(0,target-held):null,items:names?.map(name=>{const a=P.stock(state.inventory?.[cat],info("inventory:"+cat),[id,cat,[name]],now);return {name,held:a.complete&&a.fresh?a.count:null};})??[]};});
 }
 function trip(cards,config,context,routes,now){
  const mode=config.priority==="focus"?context.focus:config.priority,growth=mode==="growth",money=mode==="money"||mode==="networth";
  if(!context.canTravel||!Number.isFinite(context.deadline)||context.deadline<=now||!config.capacity)return null;
  const choices=[];
  for(const card of cards)for(const i of card.items??[]){const v=vendors[i.name];if(!v||!whole(i.need)||!i.need||!card.complete)continue;
   const route=routes.find(x=>x.destination===v[0]);if(!route||!Number.isFinite(route.duration)||route.duration<=0||now+route.duration>context.deadline)continue;
   // In growth mode, avoid natural energy overflow; unknown bar is not permission to travel.
   if(growth&&(!Number.isFinite(context.energyRoomMs)||route.duration>context.energyRoomMs))continue;
   // Standard fare is a conservative cash allowance even with an airstrip; verify fare at departure.
   const fare=route.standardFare;if(!whole(fare))continue;
   // Full loads only. The event shortage selects the item, not the load size.
   const quantity=config.capacity;
   const required=Math.min(quantity,i.need),surplus=quantity-required,cash=fare+quantity*v[1],market=context.prices?.[i.name],saving=whole(market)&&market>0?quantity*market-cash:null;
   // Extra units are retained inventory, not assumed resale proceeds. For money
   // focus, require estimated savings on the full load before suggesting it.
   if(money&&(!(saving>0)||route.mode==="business"))continue;
   if(config.budget>0&&cash>config.budget)continue;
   const arrivalAt=Number.isFinite(route.minutes)&&route.minutes>0&&route.minutes*60000<route.duration?now+route.minutes*60000:null;
   choices.push({destination:v[0],name:i.name,quantity,required,surplus,cash,duration:route.duration,departureAt:now,arrivalAt,returnBy:now+route.duration,unitPrice:v[1],need:i.need,saving,funding:(typeof tornOpportunityFunding!=="undefined"?tornOpportunityFunding:require("./opportunity-funding.js")).assess(cash,context,config)});
  }
  // Rank event progress per minute, not surplus items purchased.
  return choices.sort((a,b)=>(money?b.saving/b.duration-a.saving/a.duration:b.required/b.duration-a.required/a.duration)||a.duration-b.duration||a.cash-b.cash)[0]??null;
 }
 function marketPrices(state,info,now){if(!fresh(info("itemCatalog"),now))return {};const prices=Object.create(null);for(const item of catalog(state)){const price=item.market_value??item.value?.market_price??item.value?.market_value??item.market_price;if(typeof item.name==="string"&&whole(price)&&price>0)prices[item.name]=price;}return prices;}
 function build(windows,prefs,C,P,M,state,info,context={},routes=[],now=Date.now()){
  const cfg=norm(prefs?.eventActionSettings);
  return due(windows,C,now).flatMap(w=>{const e=C.find(w.id);if(!e)return [];const active=w.exact&&w.start<=now&&now<w.end,upcoming=w.start>now;
   if(w.id==="christmas"){if(active){const record=prefs?.christmas2026?.days?.[new Date(now).toISOString().slice(0,10)]??{},gifts=["santa","present","wheel"].filter(k=>record.tasks?.[k]===true).length,coupons=whole(record.coupons,5)?record.coupons:0;return [{id:w.id,title:gifts===3&&coupons===5?"Review Christmas Town rewards":"Complete Christmas Town daily goals",page:"daily",detail:gifts===3&&coupons===5?"":(3-gifts)+" gifts · "+(5-coupons)+" coupons remaining",cards:[]}];}
    return [{id:w.id,title:"Review the "+(upcoming?"upcoming ":"")+e.name+" event page",page:"guide",cards:[]}];}
   const cards=stockCards(w,cfg,prefs,state,info,P,M,now);if(!cards.length)return [{id:w.id,title:"Review the "+(upcoming?"upcoming ":"")+e.name+" event page",page:"guide",cards:[]}];
   const prices=marketPrices(state,info,now),t=w.id==="museum"&&upcoming?trip(cards,cfg,{...context,prices,deadline:Number.isFinite(context.deadline)?Math.min(context.deadline,w.start):null},routes,now):null;
   const shortages=cards.some(x=>x.need>0||x.items?.some(i=>i.need>0)),unknown=cards.some(x=>x.kind==="supply"?x.held===null:!x.complete),page=w.id==="museum"?"calculators":"prep";
   if(!unknown&&!shortages&&cards.every(x=>x.target!==null))return [{id:w.id,title:"Review the "+(upcoming?"upcoming ":"")+e.name+" event page",page:"guide",cards:[]}];
   return [{id:w.id,title:(upcoming?"Prepare for ":"Review ")+e.name,page,cards,trip:t,shortages,detail:unknown?"Refresh inventory to check supplies.":shortages?"Supplies below target.":"Set an event target."}];
  });
 }
 function catalog(state){const raw=state.data?.itemCatalog?.items??state.data?.itemCatalog?.data?.items??state.data?.itemCatalog?.payload?.items;return Array.isArray(raw)?raw:Object.entries(raw??{}).map(([id,x])=>({...x,id:x.id??id}));}
 function render(rows,state){const esc=tornWorkspace.esc,items=catalog(state),fmt=n=>n==null?"—":n.toLocaleString("en-US"),link=(r,text)=>'<a href="#events" data-home-event="'+esc(r.id)+'" data-home-event-page="'+esc(r.page)+'">'+esc(text)+'</a>';
  const art=name=>{const matches=items.filter(x=>x.name===name),id=matches.length===1?Number(matches[0].id):0;return Number.isSafeInteger(id)&&id>0?'<img class="event-action-art" src="https://www.torn.com/images/items/'+id+'/large.png" alt="" width="30" height="22" loading="lazy" referrerpolicy="no-referrer">':"";};
  return rows.map(r=>{if(r.trade){const t=r.trade;return '<div class="event-action-card"><div class="event-action-title">'+link(r,r.title)+'<small>'+esc(r.detail)+'</small></div><div class="event-stock-line"><span>'+art(t.item)+fmt(t.qty)+' × '+esc(t.item)+'</span><strong>$'+fmt(t.reference)+' / unit</strong></div><small>'+(t.kind==="buy"?'Reference purchase cost $'+fmt(t.cash):'Estimated net margin $'+fmt(t.estimatedProfit))+' · Verify actual listings</small>'+(t.funding?'<span class="event-funding">'+esc((typeof tornOpportunityFunding!=="undefined"?tornOpportunityFunding:require("./opportunity-funding.js")).describe(t.funding))+'</span>':"")+'<a href="https://www.torn.com/page.php?sid=ItemMarket" target="_blank" rel="noopener noreferrer">Item Market</a></div>';}if(!r.cards.length&&!r.detail)return '<div class="event-action-line">'+link(r,r.title)+'</div>';
   const cards=r.cards.map(x=>x.kind==="supply"?'<div class="event-stock-line"><span>'+ (x.items.length===1?art(x.items[0].name):"")+esc(x.label)+'</span><strong>'+fmt(x.held)+' held'+(x.target!==null?' / '+fmt(x.target):"")+'</strong>'+(x.need>0?'<span class="event-stock-short">Need '+fmt(x.need)+'</span>':"")+'</div>':'<div class="event-set"><div class="event-set-heading"><strong>'+esc(x.label)+'</strong><span>'+fmt(x.sets)+' sets'+(x.target!==null?' / '+fmt(x.target):"")+'</span></div><div class="event-set-grid">'+x.items.map(i=>'<div class="event-set-item '+(i.held===null?"unknown":i.need>0?"short":i.need===0?"ready":"")+'" title="'+esc(i.name+(i.need!==null?" · Need "+i.need:""))+'">'+art(i.name)+'<span>'+esc(i.name.replace(/ Plushie$/,""))+'</span><strong>'+fmt(i.held)+'</strong></div>').join("")+'</div></div>').join("");
   const t=r.trip,proposal=t?'<div class="event-trip"><strong>Fly to '+esc(t.destination)+' for '+fmt(t.quantity)+' × '+esc(t.name)+'</strong><span>Full load · '+fmt(t.quantity)+' slots · Estimated cash $'+fmt(t.cash)+'</span><span>'+fmt(t.required)+' for event'+(t.surplus?' · '+fmt(t.surplus)+' extra to keep or sell':"")+' · '+Math.ceil(t.duration/60000)+' min round trip</span><small>Fits the modeled window. '+(t.saving>0?'Estimated market-cost saving: $'+fmt(t.saving)+'. ':"")+'Full-load stock at arrival is not yet verified. Check stock and fare before departure.</small><span class="event-funding">'+esc((typeof tornOpportunityFunding!=="undefined"?tornOpportunityFunding:require("./opportunity-funding.js")).describe(t.funding))+'</span>'+(t.arrivalAt?'<small>Estimated arrival '+esc((typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(t.arrivalAt))+'</small>':"")+'<a href="https://www.torn.com/travelagency.php" target="_blank" rel="noopener noreferrer">Travel agency</a></div>':"";
   return '<div class="event-action-card"><div class="event-action-title">'+link(r,r.title)+(r.detail?'<small>'+esc(r.detail)+'</small>':"")+'</div>'+cards+proposal+(r.shortages&&!t?'<a href="https://www.torn.com/page.php?sid=ItemMarket" target="_blank" rel="noopener noreferrer">Compare local prices</a>':"")+(r.id==="museum"?'<a href="#events" data-home-event="museum" data-home-event-page="prep">Travel preferences</a>':"")+'</div>';
  }).join("");
 }
 function settingsMarkup(raw){const p=norm(raw),esc=tornWorkspace.esc;return tornWorkspace.panel("Event action preferences",'<form data-event-action-settings><div class="event-fields"><label>Event preparation priority<select name="priority">'+[["focus","Follow Home Focus"],["events","Event supplies"],["growth","Protect growth"],["money","Net worth"]].map(([id,label])=>'<option value="'+id+'" '+(id===p.priority?"selected":"")+'>'+label+'</option>').join("")+'</select></label>'+[["capacity","Confirmed full travel capacity (0 disables trips)",43],["budget","Trip spending limit ($; 0 = no limit)",1e12],["reserve","Protected wallet reserve ($)",1e12]].map(([k,l,max])=>'<label>'+esc(l)+'<input name="'+k+'" type="number" min="0" max="'+max+'" step="1" required value="'+p[k]+'"></label>').join("")+'</div><button type="submit" class="button secondary">Save preferences</button></form><p class="fine-print">Event priority permits optional preparation between commitments. Growth protects natural energy and shows the funding needed to preserve the known training budget. Net worth only suggests trips with an estimated cost saving against recent market values. Locked training, war and travel commitments are never displaced. Only full-load trips are suggested. Extra items may be retained or sold. Vendor prices are estimates. Wallet balance never hides an opportunity; funding shortfalls are shown separately. A nonzero spending limit remains a deliberate filter.</p>');}
 return {norm,fresh,due,categories,stockCards,trip,catalog,marketPrices,build,render,settingsMarkup,vendors};
})();
if(typeof module!=="undefined")module.exports=tornEventActions;
