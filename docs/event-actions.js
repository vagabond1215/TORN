"use strict";
// Read-only event preparation suggestions. Vendor prices are reference estimates,
// not live stock; no gameplay, transfers, purchases or consumption are automated.
// Sources: https://wiki.torn.com/wiki/Exotic_Flower_Set and /Plushie.
const tornEventActions=(()=>{
 const vendors={"Dahlia":["Mexico",300],"Orchid":["Hawaii",700],"African Violet":["South Africa",2000],"Cherry Blossom":["Japan",500],"Peony":["China",5000],"Ceibo Flower":["Argentina",500],"Edelweiss":["Switzerland",900],"Crocus":["Canada",600],"Heather":["United Kingdom",5000],"Tribulus Omanense":["United Arab Emirates",6000],"Banana Orchid":["Cayman Islands",4000],"Jaguar Plushie":["Mexico",10000],"Lion Plushie":["South Africa",400],"Panda Plushie":["China",400],"Monkey Plushie":["Argentina",400],"Chamois Plushie":["Switzerland",400],"Wolverine Plushie":["Canada",20],"Nessie Plushie":["United Kingdom",200],"Red Fox Plushie":["United Kingdom",1000],"Camel Plushie":["United Arab Emirates",14000],"Kitten Plushie":["Torn City",50],"Teddy Bear Plushie":["Torn City",30],"Sheep Plushie":["Torn City",25],"Stingray Plushie":["Cayman Islands",400]};
 const labels={love:"Love Juice",alcohol:"Alcohol",cannabis:"Cannabis",bags:"Empty Blood Bags",medical:"Medical items",beer:"Eligible beer",cans:"Energy drinks",xanax:"Xanax",candy:"Candy"};
 const whole=(n,max=1e12)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 const norm=v=>({priority:["focus","events","growth","money"].includes(v?.priority)?v.priority:"focus",capacity:whole(v?.capacity,100)?v.capacity:0,budget:whole(v?.budget)?v.budget:0,reserve:whole(v?.reserve)?v.reserve:0});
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
  const mode=config.priority==="focus"?context.focus:config.priority,growth=mode==="growth";
  if(!context.canTravel||!Number.isFinite(context.deadline)||context.deadline<=now||!whole(context.wallet)||!config.capacity||!config.budget)return null;
  const reserve=Math.max(config.reserve,growth&&whole(context.trainingReserve)?context.trainingReserve:0),available=Math.min(config.budget,Math.max(0,context.wallet-reserve));
  if(!available)return null;
  const choices=[];
  for(const card of cards)for(const i of card.items??[]){const v=vendors[i.name];if(!v||!whole(i.need)||!i.need||!card.complete)continue;
   const route=routes.find(x=>x.destination===v[0]);if(!route||!Number.isFinite(route.duration)||route.duration<=0||now+route.duration>context.deadline)continue;
   // In growth mode, avoid natural energy overflow; unknown bar is not permission to travel.
   if(growth&&(!Number.isFinite(context.energyRoomMs)||route.duration>context.energyRoomMs))continue;
   // Standard fare is a conservative cash allowance even with an airstrip; verify fare at departure.
   const fare=route.standardFare;if(!whole(fare)||fare>=available)continue;
   const quantity=Math.min(config.capacity,i.need,Math.floor((available-fare)/v[1]));if(quantity<1)continue;
   choices.push({destination:v[0],name:i.name,quantity,cash:fare+quantity*v[1],duration:route.duration,returnBy:now+route.duration,unitPrice:v[1],need:i.need});
  }
  // Complete as many missing units as possible per minute, then prefer shorter trips.
  return choices.sort((a,b)=>b.quantity/b.duration-a.quantity/a.duration||a.duration-b.duration||a.cash-b.cash)[0]??null;
 }
 function build(windows,prefs,C,P,M,state,info,context={},routes=[],now=Date.now()){
  const cfg=norm(prefs?.eventActionSettings);
  return due(windows,C,now).flatMap(w=>{const e=C.find(w.id);if(!e)return [];const active=w.exact&&w.start<=now&&now<w.end,upcoming=w.start>now;
   if(w.id==="christmas"){if(active){const record=prefs?.christmas2026?.days?.[new Date(now).toISOString().slice(0,10)]??{},gifts=["santa","present","wheel"].filter(k=>record.tasks?.[k]===true).length,coupons=whole(record.coupons,5)?record.coupons:0;return [{id:w.id,title:gifts===3&&coupons===5?"Review Christmas Town rewards":"Complete Christmas Town daily goals",page:"daily",detail:gifts===3&&coupons===5?"":(3-gifts)+" gifts · "+(5-coupons)+" coupons remaining",cards:[]}];}
    return [{id:w.id,title:"Review the "+(upcoming?"upcoming ":"")+e.name+" event page",page:"guide",cards:[]}];}
   const cards=stockCards(w,cfg,prefs,state,info,P,M,now);if(!cards.length)return [{id:w.id,title:"Review the "+(upcoming?"upcoming ":"")+e.name+" event page",page:"guide",cards:[]}];
   const t=w.id==="museum"&&upcoming?trip(cards,cfg,context,routes,now):null;
   const shortages=cards.some(x=>x.need>0||x.items?.some(i=>i.need>0)),unknown=cards.some(x=>x.kind==="supply"?x.held===null:!x.complete),page=w.id==="museum"?"calculators":"prep";
   return [{id:w.id,title:(upcoming?"Prepare for ":"Review ")+e.name,page,cards,trip:t,detail:unknown?"Refresh inventory to check supplies.":shortages?"Supplies below target.":cards.some(x=>x.target===null)?"Set an event target.":"Supply targets met."}];
  });
 }
 function catalog(state){const raw=state.data?.itemCatalog?.items??state.data?.itemCatalog?.data?.items??state.data?.itemCatalog?.payload?.items;return Array.isArray(raw)?raw:Object.entries(raw??{}).map(([id,x])=>({...x,id:x.id??id}));}
 function render(rows,state){const esc=tornWorkspace.esc,items=catalog(state),fmt=n=>n==null?"—":n.toLocaleString("en-US"),link=(r,text)=>'<a href="#events" data-home-event="'+esc(r.id)+'" data-home-event-page="'+esc(r.page)+'">'+esc(text)+'</a>';
  const art=name=>{const matches=items.filter(x=>x.name===name),id=matches.length===1?Number(matches[0].id):0;return Number.isSafeInteger(id)&&id>0?'<img class="event-action-art" src="https://www.torn.com/images/items/'+id+'/large.png" alt="" width="30" height="22" loading="lazy" referrerpolicy="no-referrer">':"";};
  return rows.map(r=>{if(!r.cards.length&&!r.detail)return '<div class="event-action-line">'+link(r,r.title)+'</div>';
   const cards=r.cards.map(x=>x.kind==="supply"?'<div class="event-stock-line"><span>'+ (x.items.length===1?art(x.items[0].name):"")+esc(x.label)+'</span><strong>'+fmt(x.held)+' held'+(x.target!==null?' / '+fmt(x.target):"")+'</strong>'+(x.need>0?'<span class="event-stock-short">Need '+fmt(x.need)+'</span>':"")+'</div>':'<div class="event-set"><div class="event-set-heading"><strong>'+esc(x.label)+'</strong><span>'+fmt(x.sets)+' sets'+(x.target!==null?' / '+fmt(x.target):"")+'</span></div><div class="event-set-grid">'+x.items.map(i=>'<div class="event-set-item '+(i.held===null?"unknown":i.need>0?"short":i.need===0?"ready":"")+'" title="'+esc(i.name+(i.need!==null?" · Need "+i.need:""))+'">'+art(i.name)+'<span>'+esc(i.name.replace(/ Plushie$/,""))+'</span><strong>'+fmt(i.held)+'</strong></div>').join("")+'</div></div>').join("");
   const t=r.trip,proposal=t?'<div class="event-trip"><strong>Fly to '+esc(t.destination)+' for '+fmt(t.quantity)+' × '+esc(t.name)+'</strong><span>Estimated cash '+ "$"+fmt(t.cash)+' · '+Math.ceil(t.duration/60000)+' min round trip</span><small>Fits before the next commitment. Verify stock, fare, capacity and funds before departure.</small><a href="https://www.torn.com/travelagency.php" target="_blank" rel="noopener noreferrer">Travel agency</a></div>':"";
   return '<div class="event-action-card"><div class="event-action-title">'+link(r,r.title)+(r.detail?'<small>'+esc(r.detail)+'</small>':"")+'</div>'+cards+proposal+'</div>';
  }).join("");
 }
 function settingsMarkup(raw){const p=norm(raw),esc=tornWorkspace.esc;return tornWorkspace.panel("Event action preferences",'<form data-event-action-settings><div class="event-fields"><label>Event preparation priority<select name="priority">'+[["focus","Follow Home Focus"],["events","Event supplies"],["growth","Protect growth"],["money","Net worth"]].map(([id,label])=>'<option value="'+id+'" '+(id===p.priority?"selected":"")+'>'+label+'</option>').join("")+'</select></label>'+[["capacity","Confirmed item capacity (0 disables trips)",100],["budget","Maximum cash per proposed trip ($)",1e12],["reserve","Protected wallet reserve ($)",1e12]].map(([k,l,max])=>'<label>'+esc(l)+'<input name="'+k+'" type="number" min="0" max="'+max+'" step="1" required value="'+p[k]+'"></label>').join("")+'</div><button type="submit" class="button secondary">Save preferences</button></form><p class="fine-print">Event priority permits optional preparation between commitments. Growth also protects natural energy and the known training budget. Locked training, war and travel commitments are never displaced. Vendor prices are estimates; capacity and cash limits are player-set.</p>');}
 return {norm,fresh,due,categories,stockCards,trip,build,render,settingsMarkup,vendors};
})();
if(typeof module!=="undefined")module.exports=tornEventActions;
