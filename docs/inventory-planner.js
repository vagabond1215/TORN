"use strict";
// Personal planning only. No game actions, inventory reads or inferred activity reserves.
const tornInventoryPlanner=(()=>{
 const categories=["Medical","Drug","Energy Drink","Alcohol","Candy","Supply Pack","Booster","Enhancer","Tool","Material","Flower","Plushie","Other"];
 const purposes=["Training","War","Crime","Travel","Events","Organized Crime","General"];
 const id=v=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0?v:typeof v==="string"&&/^[1-9]\d*$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):null;
 const qty=v=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0?v:typeof v==="string"&&/^\d+$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):null;
 const name=v=>typeof v==="string"?v.trim().toLowerCase():"";
 const safeProduct=(a,b)=>Number.isSafeInteger(a*b)?a*b:null;
 function catalog(raw){
  const rows=Array.isArray(raw)?raw:raw&&typeof raw==="object"?Object.entries(raw).map(([k,v])=>({...v,id:v?.id??k})):[];
  const counts=new Map();for(const r of rows){const k=id(r?.id);if(k)counts.set(k,(counts.get(k)??0)+1);}
  return rows.flatMap(r=>{const k=id(r?.id),cat=r?.type??r?.category,p=qty(r?.market_value??r?.value?.market_price??r?.value?.market_value??r?.market_price);
   return k&&counts.get(k)===1&&categories.includes(cat)&&name(r.name)?[{id:k,name:r.name,category:cat,price:p>0&&r.is_tradable!==false?p:null}]:[];
  }).sort((a,b)=>a.name.localeCompare(b.name)||a.id-b.id);
 }
 function reserves(raw){
  if(!Array.isArray(raw))return [];
  const map=new Map(),conflict=new Set();
  for(const r of raw){const k=id(r?.id),n=qty(r?.target);if(!k||!purposes.includes(r?.purpose)||n===null||n===0)continue;const key=k+":"+r.purpose;if(map.has(key)&&map.get(key).target!==n)conflict.add(key);else map.set(key,{id:k,purpose:r.purpose,target:n});}
  return [...map].filter(([k])=>!conflict.has(k)).map(([,v])=>v).slice(0,200);
 }
 function edit(raw,entry){
  const rows=reserves(raw),k=id(entry?.id),n=qty(entry?.target);if(!k||!purposes.includes(entry?.purpose)||n===null)return rows;
  const next=rows.filter(r=>r.id!==k||r.purpose!==entry.purpose);if(n>0&&next.length<200)next.push({id:k,purpose:entry.purpose,target:n});return next;
 }
 function recent(info,now,ttl){return Number.isSafeInteger(info?.at)&&info.at>0&&info.at<=now&&now-info.at<ttl&&!info.cached&&!info.error&&!info.failure;}
 function observation(item,inventory,info,now,ttl=900000){
  const cat=item.category,rows=inventory?.[cat],source=info?.[cat];
  if(!Array.isArray(rows)||!recent(source,now,ttl)||source.coverage!=="page-end")return {quantity:null,state:"Incomplete / retained"};
  const matches=[];
  for(const r of rows){
   const k=id(r?.item_id??r?.item?.id??r?.id),n=name(r?.name??r?.item?.name);
   if(!k){if(!n||n===name(item.name))return {quantity:null,state:"Ambiguous identity"};continue;}
   if(k===item.id){if(n&&n!==name(item.name)||r.uid!=null||r.unique_id!=null||r.equipped===true)return {quantity:null,state:"Ambiguous / individually tracked"};const count=qty(r.amount??r.quantity);if(count===null)return {quantity:null,state:"Invalid quantity"};matches.push(count);}
   else if(n===name(item.name))return {quantity:null,state:"Conflicting item identity"};
  }
  if(matches.length>1)return {quantity:null,state:"Ambiguous duplicate stacks"};
  return {quantity:matches[0]??0,state:"Complete recent category"};
 }
 function review(raw,items,inventory,info,{now=Date.now(),ttl=900000,priceRecent=false,capacity=null}={}){
  const grouped=new Map();for(const r of reserves(raw)){if(!grouped.has(r.id))grouped.set(r.id,[]);grouped.get(r.id).push(r);}
  const rows=[...grouped].map(([key,targets])=>{
   const item=items.find(x=>x.id===key),sum=targets.reduce((n,r)=>n+r.target,0),target=Number.isSafeInteger(sum)?sum:null;
   const o=item?observation(item,inventory,info,now,ttl):{quantity:null,state:"Catalog match unavailable"};
   const shortage=target!==null&&o.quantity!==null?Math.max(0,target-o.quantity):null,excess=target!==null&&o.quantity!==null?Math.max(0,o.quantity-target):null;
   const price=priceRecent?item?.price??null:null;
   return {id:key,name:item?.name??"Item #"+key,category:item?.category??null,targets,target,...o,price,shortage,excess,restock:shortage===0?0:shortage!==null&&price!==null?safeProduct(shortage,price):null,aboveValue:excess===0?0:excess!==null&&price!==null?safeProduct(excess,price):null,stackValue:o.quantity===0?0:o.quantity!==null&&price!==null?safeProduct(o.quantity,price):null};
  }).sort((a,b)=>a.name.localeCompare(b.name));
  const total=k=>{if(!rows.length||rows.some(r=>r[k]===null))return null;const n=rows.reduce((s,r)=>s+r[k],0);return Number.isSafeInteger(n)?n:null;};
  const restock=total("restock"),aboveValue=total("aboveValue"),stackValue=total("stackValue"),funding=qty(capacity);
  return {rows,restock,aboveValue,stackValue,known:rows.filter(r=>r.quantity!==null).length,capacity:funding,gap:restock!==null&&funding!==null?Math.max(0,restock-funding):null};
 }
 let p=null,notice="",noticeOwner=null;
 const prefs=()=>p??=tornWorkspace.preference("inventory-reserves",[["review","Review"]],{tab:"review",targets:[],scope:"all"});
 const esc=x=>tornWorkspace.esc(x),fmt=x=>Number.isFinite(x)?x.toLocaleString("en-US"):"—",cash=x=>x===null||x===undefined?"—":"$"+fmt(x);
 const metric=(k,v)=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>';
 function render(){
  const owner=String(tornGuideApi.state.identity?.id??"guest");if(owner!==noticeOwner){noticeOwner=owner;notice="";}
  if(!tornGuideApi.isConnected()||owner==="guest")return "";
  const s=tornGuideApi.state,items=catalog(s.data?.itemCatalog?.items),now=Date.now(),ttl=tornGuideApi.TTL?.itemCatalog??900000,priceRecent=recent(tornGuideApi.sourceInfo("itemCatalog"),now,ttl);
  const info=Object.fromEntries(categories.map(k=>[k,tornGuideApi.sourceInfo("inventory:"+k)])),capacity=typeof tornMoneyGuide!=="undefined"?tornMoneyGuide.fundingCapacity():null;
  const data=prefs().get(),r=review(data.targets,items,s.inventory,info,{now,priceRecent,capacity}),scope=["all","shortage","excess","unknown"].includes(data.scope)?data.scope:"all",visible=r.rows.filter(x=>scope==="all"||scope==="shortage"&&x.shortage>0||scope==="excess"&&x.excess>0||scope==="unknown"&&x.quantity===null);
  const options=(values,value)=>values.map(([k,l])=>'<option value="'+esc(k)+'" '+(k===value?"selected":"")+'>'+esc(l)+'</option>').join("");
  const form='<form data-inventory-reserve-form class="money-budget"><div class="money-budget-inputs"><label>Item<select name="item" required><option value="">Choose catalog item</option>'+options(items.map(x=>[x.id,x.name+" · "+x.category]),null)+'</select></label><label>Purpose<select name="purpose">'+options(purposes.map(x=>[x,x]),"General")+'</select></label><label>Reserve quantity<input name="target" type="number" min="0" max="9007199254740991" step="1" required></label></div><button type="submit" '+(!items.length?"disabled":"")+'>Set reserve</button></form>';
  const table='<div class="workspace-table-wrap"><table class="workspace-table crime-table"><thead><tr>'+["Item / purpose","Observed quantity","Combined reserve","Shortage","Above entered reserve","Restock estimate","Evidence"].map(k=>'<th scope="col">'+esc(k)+'</th>').join("")+'</tr></thead><tbody>'+visible.map(x=>'<tr><td data-label="Item / purpose"><strong>'+esc(x.name)+'</strong>'+x.targets.map(t=>'<div>'+esc(t.purpose+" · "+fmt(t.target))+' <button type="button" class="text-button" data-inventory-reserve-remove="'+x.id+'" data-reserve-purpose="'+esc(t.purpose)+'">Remove</button></div>').join("")+'</td><td data-label="Observed quantity">'+fmt(x.quantity)+'</td><td data-label="Combined reserve">'+fmt(x.target)+'</td><td data-label="Shortage">'+fmt(x.shortage)+'</td><td data-label="Above entered reserve">'+fmt(x.excess)+'</td><td data-label="Restock estimate">'+cash(x.restock)+'</td><td data-label="Evidence">'+esc(x.state)+(x.category?'<div><button type="button" class="text-button" data-inventory-load="'+esc(x.category)+'">Load / refresh category</button></div>':"")+'</td></tr>').join("")+'</tbody></table></div>';
  return tornWorkspace.panel("Activity reserves and restocking",'<p class="fine-print">Set personal item quantities for independent activity commitments. Targets for the same item are additive; use General for a shared stock instead of counting it twice. Zero removes the selected purpose. This does not replace scheduler reservations or authorize spending. Gear, unique instances and untracked items are excluded from this planner.</p>'+tornWorkspace.apiSource("Catalog valuations","itemCatalog")+form+(notice?'<p role="status">'+esc(notice)+'</p>':"")+'<div class="workspace-metrics">'+[["Quantity coverage",r.known+" / "+r.rows.length],["Estimated restock",cash(r.restock)],["Tracked stack value",cash(r.stackValue)],["Value above entered reserves",cash(r.aboveValue)],["Reviewed Money capacity",cash(r.capacity)],["Estimated funding gap",cash(r.gap)]].map(([k,v])=>metric(k,v)).join("")+'</div><div class="attack-filters"><label>Review scope<select data-inventory-reserve-scope>'+options([["all","All tracked"],["shortage","Known shortages"],["excess","Above entered reserve"],["unknown","Quantity unknown"]],scope)+'</select></label><small>'+visible.length+' / '+r.rows.length+' tracked items</small></div>'+(visible.length?table:"<p>No matching reserve entries.</p>")+'<p class="fine-print">Unknown quantity or price suppresses affected totals. Values are gross catalog estimates, not verified sale proceeds or purchase quotes. Above-reserve stock is not necessarily safe to sell: equipment, active plans, faction commitments and other needs may not be included. Money capacity protects the entered budget and reserves; compare only incremental spending not already earmarked. <a href="#money">Review budget</a> · <a href="#crime">Crime</a> · <a href="#war">War</a> · <a href="#events">Events</a> · <a href="#calendar">Calendar</a>.</p>');
 }
 function wire(view){
  if(view.dataset.inventoryReserveBound)return;view.dataset.inventoryReserveBound="1";
  const active=()=>location.hash==="#inventory"&&tornGuideApi.isConnected()&&String(tornGuideApi.state.identity?.id??"guest")===noticeOwner&&noticeOwner!=="guest";
  const draw=()=>{const host=view.querySelector("[data-inventory-reserve-host]");if(host)host.innerHTML=render();};
  const save=entry=>{notice=prefs().update(old=>({targets:edit(old.targets,entry)}))?"Reserve updated locally.":"Browser storage unavailable; change may not persist.";draw();};
  view.addEventListener("submit",e=>{if(!active()||!e.target.matches("[data-inventory-reserve-form]"))return;e.preventDefault();const d=new FormData(e.target),k=id(d.get("item")),n=qty(d.get("target")),purpose=String(d.get("purpose"));if(!k||n===null||!purposes.includes(purpose)||!catalog(tornGuideApi.state.data?.itemCatalog?.items).some(x=>x.id===k))return;save({id:k,purpose,target:n});});
  view.addEventListener("click",e=>{const b=e.target.closest("[data-inventory-reserve-remove]");if(!b||!active())return;save({id:id(b.dataset.inventoryReserveRemove),purpose:b.dataset.reservePurpose,target:0});});
  view.addEventListener("change",e=>{if(!active()||!e.target.matches("[data-inventory-reserve-scope]")||!["all","shortage","excess","unknown"].includes(e.target.value))return;prefs().patch({scope:e.target.value});draw();view.querySelector("[data-inventory-reserve-scope]")?.focus({preventScroll:true});});
 }
 return {catalog,reserves,edit,observation,review,render,wire,categories,purposes};
})();
if(typeof module!=="undefined")module.exports=tornInventoryPlanner;
