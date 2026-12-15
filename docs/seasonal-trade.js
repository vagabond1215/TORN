"use strict";
// Seasonal trading is opt-in and reference-price based. No orders or external key sharing.
const tornSeasonalTrade=(()=>{
 const rules={"420":{category:"Drug",names:["Cannabis"]},valentine:{category:"Drug",names:["Love Juice"]},patrick:{category:"Alcohol"},beer:{category:"Alcohol",names:["Bottle of Beer","Glass of Beer"]},caffeine:{category:"Energy Drink"},diabetes:{category:"Candy"},blood:{category:"Medical",names:["Empty Blood Bag"]}};
 const whole=(v,max=1e12)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
 const price=v=>whole(v)&&v>0?v:0;
 function normalize(raw){const out={};for(const [event,rule] of Object.entries(rules)){const v=raw?.[event];if(!v||typeof v.item!=="string"||v.item.length>100||!v.item.trim()||(rule.names&&!rule.names.includes(v.item)))continue;out[event]={item:v.item,enabled:v.enabled===true,reserve:whole(v.reserve,1000000)?v.reserve:0,extra:whole(v.extra,1000000)?v.extra:0,buyMax:price(v.buyMax),sellMin:price(v.sellMin),costBasis:price(v.costBasis),budget:whole(v.budget)?v.budget:0,sellDays:whole(v.sellDays,90)?v.sellDays:21};}return out;}
 function itemList(id,items){const r=rules[id];if(!r)return [];if(r.names)return r.names;return [...new Set(items.filter(x=>[x.type,x.category].some(v=>v===r.category)&&typeof x.name==="string").map(x=>x.name))].sort();}
 function evaluate(id,v,stock,reference,window,context,settings,now){
  if(!v?.enabled||!stock?.complete||!stock.fresh||!whole(stock.count)||!price(reference)||!window||!Number.isFinite(window.start)||window.start<=now)return null;
  const days=(window.start-now)/86400000,surplus=Math.min(v.extra,Math.max(0,stock.count-v.reserve)),net=Math.floor(reference*.95);
  // A catalogue reference is not a realizable quote. Sale review requires a known cost basis.
  if(v.sellMin&&v.costBasis&&days<=v.sellDays&&surplus>0&&reference>=v.sellMin&&net>v.costBasis)return {kind:"sell",item:v.item,qty:surplus,reference,net,estimatedProfit:(net-v.costBasis)*surplus};
  if(days<=v.sellDays||!v.buyMax||!v.budget||!v.sellMin||reference>v.buyMax||Math.floor(v.sellMin*.95)<=reference||!whole(context.wallet))return null;
  const mode=settings.priority==="focus"?context.focus:settings.priority,protect=mode==="growth";
  if(protect&&!whole(context.trainingReserve))return null;
  const available=Math.min(v.budget,Math.max(0,context.wallet-Math.max(settings.reserve,protect?context.trainingReserve:0)));
  const qty=Math.min(Math.max(0,v.reserve+v.extra-stock.count),Math.floor(available/reference));
  return qty>0?{kind:"buy",item:v.item,qty,reference,cash:qty*reference,estimatedProfit:(Math.floor(v.sellMin*.95)-reference)*Math.min(qty,Math.max(0,stock.count+qty-v.reserve))}:null;
 }
 function categories(raw){return [...new Set(Object.entries(normalize(raw)).filter(([,v])=>v.enabled).map(([id])=>rules[id].category))];}
 function stock(id,v,state,info,P,now){const rule=rules[id];return rule&&v?P.stock(state.inventory?.[rule.category],info("inventory:"+rule.category),["watch",rule.category,[v.item]],now):null;}
 // A saved event target may require more than the explicit trading reserve.
 function protectedReserve(id,v,w,prefs,P,state,info,now){
  const rule=rules[id],plan=prefs?.eventPlans?.[id+":"+new Date(w.start).getUTCFullYear()]?.targets??{};let reserve=v.reserve;
  for(const [key,cat,names] of P.supplies[id]??[]){if(cat!==rule.category||(names&&!names.includes(v.item))||!whole(plan[key],1000000))continue;
   const total=P.stock(state.inventory?.[cat],info("inventory:"+cat),[key,cat,names],now),own=stock(id,v,state,info,P,now);
   if(!total.complete||!total.fresh||!own?.complete||!own.fresh||total.count<own.count)return null;
   reserve=Math.max(reserve,Math.max(0,plan[key]-(total.count-own.count)));
  }return reserve;
 }
 function actions(windows,prefs,state,info,P,C,context,settings,items,prices,now){
  const watches=normalize(prefs?.seasonalTrade);const rows=[];
  for(const [id,v] of Object.entries(watches)){if(!v.enabled||!itemList(id,items).includes(v.item))continue;const w=windows.filter(x=>x.id===id&&x.start>now).sort((a,b)=>a.start-b.start)[0];if(!w)continue;const reserve=protectedReserve(id,v,w,prefs,P,state,info,now);if(reserve===null)continue;const s=stock(id,v,state,info,P,now),a=evaluate(id,{...v,reserve},s,prices[v.item],w,context,settings,now);if(!a)continue;const e=C.find(id);if(e)rows.push({id,title:(a.kind==="buy"?"Review low price: ":"Review surplus sale: ")+a.item,page:"trade",cards:[],detail:e.name,trade:a});}
  return rows.slice(0,3);
 }
 function render(id,raw,state,info,P,items,prices,now=Date.now()){
  const rule=rules[id];if(!rule)return "";const esc=tornWorkspace.esc,choices=itemList(id,items),v=normalize(raw)[id]??{item:choices[0]??"",enabled:false,reserve:0,extra:0,buyMax:0,sellMin:0,costBasis:0,budget:0,sellDays:21},s=stock(id,v,state,info,P,now),fmt=n=>Number.isSafeInteger(n)?n.toLocaleString("en-US"):"—";
  const fields=[["reserve","Keep for personal use",1000000],["extra","Extra units to accumulate",1000000],["buyMax","Buy ceiling ($/unit)",1e12],["sellMin","Sell target ($/unit, before fees)",1e12],["costBasis","Average purchase cost ($/unit)",1e12],["budget","Maximum cash per suggested purchase ($)",1e12],["sellDays","Review sales within days before event",90]];
  return tornWorkspace.panel("Seasonal trading",'<p>Accumulate when prices are low and review surplus sales before the event. Your personal reserve and saved supply target are protected. Suggested sales are capped at your extra-stock target.</p><p><strong>'+esc(v.item||"Choose an item")+'</strong> · Held: '+(s?.complete&&s.fresh?fmt(s.count):"—")+' · Market reference: '+(prices[v.item]?"$"+fmt(prices[v.item]):"—")+'</p><form data-seasonal-trade="'+esc(id)+'"><label><input type="checkbox" name="enabled" '+(v.enabled?"checked":"")+'> Enable price watch</label><div class="event-fields"><label>Item<select name="item" required><option value="">Choose item</option>'+choices.map(x=>'<option value="'+esc(x)+'" '+(v.item===x?"selected":"")+'>'+esc(x)+'</option>').join("")+'</select></label>'+fields.map(([k,l,max])=>'<label>'+esc(l)+'<input type="number" name="'+k+'" min="0" max="'+max+'" step="1" required value="'+v[k]+'"></label>').join("")+'</div><button class="button secondary" type="submit">Save watch</button></form><p>Item Market sale estimates deduct 5% tax. Catalogue prices are daily market references, not guaranteed buy or sell quotes. A zero price or budget disables the corresponding trigger. Review actual listings and available quantities before trading. Historical seasonality and foreign stock checks are not connected yet.</p><p><a href="https://www.torn.com/page.php?sid=ItemMarket" target="_blank" rel="noopener noreferrer">Item Market</a> · <a href="https://torn-tracker.com/guide/website/item-prices/" target="_blank" rel="noopener noreferrer">Historical price research</a> · <a href="https://weav3r.dev/travel-stock" target="_blank" rel="noopener noreferrer">Foreign stock</a></p>');
 }
 return {rules,normalize,itemList,evaluate,categories,stock,protectedReserve,actions,render};
})();
if(typeof module!=="undefined")module.exports=tornSeasonalTrade;
