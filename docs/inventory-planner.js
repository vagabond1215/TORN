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
 function categoryState(rows,source,now,ttl){
  if(!Array.isArray(rows))return source?.error||source?.failure?"Unavailable":"Not loaded";
  if(!recent(source,now,ttl))return "Retained / stale";
  return source.coverage==="page-end"?"Complete recent":source.coverage==="partial"?"Partial recent":"Coverage unknown";
 }
 function loadedSearch(inventory,info,types,query,now,ttls={}){
  const q=name(query).slice(0,120),rows=[];if(!q)return rows;
  for(const category of types){
   const list=inventory?.[category];if(!Array.isArray(list))continue;
   const state=categoryState(list,info?.[category],now,ttls[category]??900000);
   for(const item of list){
    const k=id(item?.item_id??item?.item?.id??item?.id),label=item?.name??item?.item?.name;
    if(typeof label!=="string"||!label.trim())continue;
    if(!name(label).includes(q)&&String(k)!==q)continue;
    rows.push({name:label,id:k,category,quantity:qty(item.amount??item.quantity),state,equipped:item.equipped===true});
   }
  }
  return rows.sort((a,b)=>a.name.localeCompare(b.name)||a.category.localeCompare(b.category));
 }
 function categoryReview(items,inventory,info,types,{now=Date.now(),ttls={},priceRecent=false}={}){
  const byId=new Map(items.map(x=>[x.id,x])),rows=[];
  for(const category of types){
   const list=inventory?.[category],state=categoryState(list,info?.[category],now,ttls[category]??900000),eligible=categories.includes(category);
   let priced=0,subtotal=0,overflow=false;
   if(eligible&&state==="Complete recent"&&priceRecent){
    const counts=new Map(),names=new Map();
    for(const row of list){const k=id(row?.item_id??row?.item?.id??row?.id),n=name(row?.name??row?.item?.name);if(k)counts.set(k,(counts.get(k)??0)+1);if(n)names.set(n,(names.get(n)??0)+1);}
    for(const row of list){
     const k=id(row?.item_id??row?.item?.id??row?.id),item=byId.get(k),n=name(row?.name??row?.item?.name),count=qty(row?.amount??row?.quantity);
     if(!item||item.category!==category||counts.get(k)!==1||n&&(n!==name(item.name)||names.get(n)!==1)||row.uid!=null||row.unique_id!=null||row.equipped===true||count===null||item.price===null)continue;
     const value=safeProduct(count,item.price);if(value===null||!Number.isSafeInteger(subtotal+value)){overflow=true;continue;}
     priced++;subtotal+=value;
    }
   }
   const observed=Array.isArray(list)?list.length:null;
   rows.push({category,state,observed,eligible,priced,value:!overflow&&eligible&&state==="Complete recent"&&priceRecent&&(priced>0||observed===0)?subtotal:null,completeValue:!overflow&&eligible&&state==="Complete recent"&&priceRecent&&priced===observed});
  }
  return rows;
 }
 function priorityReview(rows,{mode="name",priority="growth",interests=[]}={}){
  const matches={Training:["Training"],War:["War","Attack"],Crime:["Crime"],Travel:["Travel"],Events:[],"Organized Crime":["OC"],General:[]};
  const focus={growth:"Training",crime:"Crime"}[priority];
  const score=r=>r.targets.some(t=>t.purpose===focus)?2:r.targets.some(t=>(matches[t.purpose]??[]).some(s=>interests.includes(s)))?1:0;
  return [...rows].sort((a,b)=>{
   const known=x=>x.shortage===null?2:x.shortage>0?0:1;
   if(mode==="shortage")return known(a)-known(b)||(b.shortage??0)-(a.shortage??0)||a.name.localeCompare(b.name);
   if(mode==="cost")return (a.restock===null?1:0)-(b.restock===null?1:0)||(b.restock??0)-(a.restock??0)||a.name.localeCompare(b.name);
   if(mode==="focus")return known(a)-known(b)||score(b)-score(a)||a.name.localeCompare(b.name);
   return a.name.localeCompare(b.name);
  });
 }
 function review(raw,items,inventory,info,{now=Date.now(),ttl=900000,ttls={},priceRecent=false,capacity=null}={}){
  const grouped=new Map();for(const r of reserves(raw)){if(!grouped.has(r.id))grouped.set(r.id,[]);grouped.get(r.id).push(r);}
  const rows=[...grouped].map(([key,targets])=>{
   const item=items.find(x=>x.id===key),sum=targets.reduce((n,r)=>n+r.target,0),target=Number.isSafeInteger(sum)?sum:null;
   const o=item?observation(item,inventory,info,now,ttls[item.category]??ttl):{quantity:null,state:"Catalog match unavailable"};
   const shortage=target!==null&&o.quantity!==null?Math.max(0,target-o.quantity):null,excess=target!==null&&o.quantity!==null?Math.max(0,o.quantity-target):null;
   const price=priceRecent?item?.price??null:null;
   return {id:key,name:item?.name??"Item #"+key,category:item?.category??null,targets,target,...o,price,shortage,excess,restock:shortage===0?0:shortage!==null&&price!==null?safeProduct(shortage,price):null,aboveValue:excess===0?0:excess!==null&&price!==null?safeProduct(excess,price):null,stackValue:o.quantity===0?0:o.quantity!==null&&price!==null?safeProduct(o.quantity,price):null};
  }).sort((a,b)=>a.name.localeCompare(b.name));
  const total=k=>{if(!rows.length||rows.some(r=>r[k]===null))return null;const n=rows.reduce((s,r)=>s+r[k],0);return Number.isSafeInteger(n)?n:null;};
  const restock=total("restock"),aboveValue=total("aboveValue"),stackValue=total("stackValue"),funding=qty(capacity);
  return {rows,restock,aboveValue,stackValue,known:rows.filter(r=>r.quantity!==null).length,capacity:funding,gap:restock!==null&&funding!==null?Math.max(0,restock-funding):null};
 }
 let p=null,notice="",noticeOwner=null;
 const prefs=()=>p??=tornWorkspace.preference("inventory-reserves",[["review","Review"]],{tab:"review",targets:[],scope:"all",sort:"name",query:""});
 const esc=x=>tornWorkspace.esc(x),fmt=x=>Number.isFinite(x)?x.toLocaleString("en-US"):"—",cash=x=>x===null||x===undefined?"—":"$"+fmt(x);
 let editing=null;
 const metric=(k,v)=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>';
 function render(){
  const owner=String(tornGuideApi.state.identity?.id??"guest");if(owner!==noticeOwner){noticeOwner=owner;notice="";editing=null;}
  if(!tornGuideApi.isConnected()||owner==="guest")return "";
  const s=tornGuideApi.state,items=catalog(s.data?.itemCatalog?.items),now=Date.now(),ttl=tornGuideApi.TTL?.itemCatalog??900000,priceRecent=recent(tornGuideApi.sourceInfo("itemCatalog"),now,ttl);
  const types=tornGuideApi.inventoryTypes??categories,info=Object.fromEntries(types.map(k=>[k,tornGuideApi.sourceInfo("inventory:"+k)])),ttls=Object.fromEntries(types.map(k=>[k,tornGuideApi.TTL?.["inventory:"+k]??900000])),capacity=typeof tornMoneyGuide!=="undefined"?tornMoneyGuide.fundingCapacity():null;
  const data=prefs().get(),r=review(data.targets,items,s.inventory,info,{now,ttls,priceRecent,capacity}),scope=["all","shortage","excess","unknown"].includes(data.scope)?data.scope:"all",sort=["name","shortage","cost","focus"].includes(data.sort)?data.sort:"name",road=typeof tornRoadmap!=="undefined"?tornRoadmap.preferences():{},interests=typeof tornRoadmap!=="undefined"?tornRoadmap.selectedStyles():[],visible=priorityReview(r.rows,{mode:sort,priority:road.priority,interests}).filter(x=>scope==="all"||scope==="shortage"&&x.shortage>0||scope==="excess"&&x.excess>0||scope==="unknown"&&x.quantity===null);
  const options=(values,value)=>values.map(([k,l])=>'<option value="'+esc(k)+'" '+(k===value?"selected":"")+'>'+esc(l)+'</option>').join("");
  const form='<form data-inventory-reserve-form class="money-budget"><div class="money-budget-inputs"><label>Item<select name="item" required '+(editing?"disabled":"")+'><option value="">Choose catalog item</option>'+options(items.map(x=>[x.id,x.name+" · "+x.category]),editing?.id??null)+'</select></label><label>Purpose<select name="purpose" '+(editing?"disabled":"")+'>'+options(purposes.map(x=>[x,x]),editing?.purpose??"General")+'</select></label><label>Reserve quantity<input name="target" type="number" min="0" max="9007199254740991" step="1" required value="'+esc(editing?.target??"")+'"></label></div><button type="submit" '+(!items.length?"disabled":"")+'>Set reserve</button>'+(editing?'<button type="button" data-inventory-reserve-cancel>Cancel edit</button>':"")+'</form>';
  const table='<div class="workspace-table-wrap"><table class="workspace-table crime-table"><thead><tr>'+["Item / purpose","Observed quantity","Combined reserve","Shortage","Above entered reserve","Restock estimate","Evidence"].map(k=>'<th scope="col">'+esc(k)+'</th>').join("")+'</tr></thead><tbody>'+visible.map(x=>'<tr><td data-label="Item / purpose"><strong>'+esc(x.name)+'</strong>'+x.targets.map(t=>'<div>'+esc(t.purpose+" · "+fmt(t.target))+' <button type="button" class="text-button" data-inventory-reserve-edit="'+x.id+'" data-reserve-purpose="'+esc(t.purpose)+'">Edit</button> <button type="button" class="text-button" data-inventory-reserve-remove="'+x.id+'" data-reserve-purpose="'+esc(t.purpose)+'">Remove</button></div>').join("")+'</td><td data-label="Observed quantity">'+fmt(x.quantity)+'</td><td data-label="Combined reserve">'+fmt(x.target)+'</td><td data-label="Shortage">'+fmt(x.shortage)+'</td><td data-label="Above entered reserve">'+fmt(x.excess)+'</td><td data-label="Restock estimate">'+cash(x.restock)+'</td><td data-label="Evidence">'+esc(x.state)+(x.category?'<div><button type="button" class="text-button" data-inventory-load="'+esc(x.category)+'">Load / refresh category</button></div>':"")+'</td></tr>').join("")+'</tbody></table></div>';
  const coverage=categoryReview(items,s.inventory,info,types,{now,ttls,priceRecent}),complete=coverage.filter(x=>x.state==="Complete recent").length,loaded=coverage.filter(x=>x.observed!==null).length,query=String(data.query??"").slice(0,120),found=loadedSearch(s.inventory,info,types,query,now,ttls);
  const th=labels=>labels.map(k=>'<th scope="col">'+esc(k)+'</th>').join("");
  const wrap=(cols,rows)=>'<div class="workspace-table-wrap"><table class="workspace-table crime-table"><thead><tr>'+th(cols)+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((x,i)=>'<td data-label="'+esc(cols[i])+'">'+esc(x)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
  const search='<form data-inventory-search class="attack-filters"><label>Search loaded items by name or exact ID<input name="query" maxlength="120" value="'+esc(query)+'"></label><button type="submit">Search</button><button type="button" data-inventory-search-clear>Clear</button></form><p role="status" class="fine-print">'+(query.trim()?esc(found.length+" matching observed rows; showing "+Math.min(found.length,100)):"Search across loaded categories only.")+' Unloaded or partial categories may contain additional items.</p>'+(found.length?wrap(["Item","ID","Category","Observed quantity","Evidence"],found.slice(0,100).map(x=>[x.name+(x.equipped?" (equipped)":""),fmt(x.id),x.category,fmt(x.quantity),x.state])):"");
  const coverageTable=wrap(["Category","Observation","Rows","Priced rows","Catalog subtotal"],coverage.map(x=>[x.category,x.state,fmt(x.observed),x.eligible?fmt(x.priced):"Excluded",x.value===null?"—":cash(x.value)+(x.completeValue?"":" (priced subset)")]));
  const overview=tornWorkspace.panel("Inventory search and coverage",search+'<details class="war-efficiency"><summary>Category coverage and stack valuation · '+loaded+' / '+types.length+' loaded · '+complete+' recent complete</summary>'+tornWorkspace.apiSource("Catalog valuations","itemCatalog")+coverageTable+'<p class="fine-print">Only unique ordinary stack identities in complete recent categories with recent catalog prices are valued. Unpriced, ambiguous, individually tracked and excluded categories are not valued. A priced subset is not a category total or net worth. No market quotes or sales inferred. Use the existing category controls to load or refresh specific categories.</p></details>');
  return overview+tornWorkspace.panel("Activity reserves and restocking",'<p class="fine-print">Set personal item quantities for independent activity commitments. Targets for the same item are additive; use General for a shared stock instead of counting it twice. Zero removes the selected purpose. This does not replace scheduler reservations or authorize spending. Gear, unique instances and untracked items are excluded from this planner.</p>'+tornWorkspace.apiSource("Catalog valuations","itemCatalog")+form+(notice?'<p role="status">'+esc(notice)+'</p>':"")+'<div class="workspace-metrics">'+[["Quantity coverage",r.known+" / "+r.rows.length],["Estimated restock",cash(r.restock)],["Tracked stack value",cash(r.stackValue)],["Value above entered reserves",cash(r.aboveValue)],["Reviewed Money capacity",cash(r.capacity)],["Estimated funding gap",cash(r.gap)]].map(([k,v])=>metric(k,v)).join("")+'</div><div class="attack-filters"><label>Review scope<select data-inventory-reserve-scope>'+options([["all","All tracked"],["shortage","Known shortages"],["excess","Above entered reserve"],["unknown","Quantity unknown"]],scope)+'</select></label><label>Sort<select data-inventory-reserve-sort>'+options([["name","Item name"],["shortage","Largest shortage"],["cost","Largest restock estimate"],["focus","Shared focus / interests"]],sort)+'</select></label><small>'+visible.length+' / '+r.rows.length+' tracked items</small></div>'+(visible.length?table:"<p>No matching reserve entries.</p>")+'<p class="fine-print">Focus sorting groups known shortages ahead of covered or unknown entries, then favors explicitly matched activity interests or Growth/Crime priority. It is not a deadline or purchase recommendation. Unknown quantity or price suppresses affected totals. Values are gross catalog estimates, not verified sale proceeds or purchase quotes. Above-reserve stock is not necessarily safe to sell: equipment, active plans, faction commitments and other needs may not be included. Money capacity protects the entered budget and reserves; compare only incremental spending not already earmarked. <a href="#money">Review budget</a> · <a href="#crime">Crime</a> · <a href="#war">War</a> · <a href="#events">Events</a> · <a href="#calendar">Calendar</a>.</p>');
 }
 function wire(view){
  if(view.dataset.inventoryReserveBound)return;view.dataset.inventoryReserveBound="1";
  const active=()=>location.hash==="#inventory"&&tornGuideApi.isConnected()&&String(tornGuideApi.state.identity?.id??"guest")===noticeOwner&&noticeOwner!=="guest";
  const draw=()=>{const host=view.querySelector("[data-inventory-reserve-host]");if(host)host.innerHTML=render();};
  const save=entry=>{editing=null;notice=prefs().update(old=>({targets:edit(old.targets,entry)}))?"Reserve updated locally.":"Browser storage unavailable; change may not persist.";draw();};
  view.addEventListener("submit",e=>{if(!active()||!e.target.matches("[data-inventory-reserve-form]"))return;e.preventDefault();const d=new FormData(e.target),k=editing?.id??id(d.get("item")),n=qty(d.get("target")),purpose=editing?.purpose??String(d.get("purpose"));if(!k||n===null||!purposes.includes(purpose)||!catalog(tornGuideApi.state.data?.itemCatalog?.items).some(x=>x.id===k))return;save({id:k,purpose,target:n});});
  view.addEventListener("submit",e=>{if(!active()||!e.target.matches("[data-inventory-search]"))return;e.preventDefault();prefs().patch({query:String(new FormData(e.target).get("query")??"").trim().slice(0,120)});draw();view.querySelector("[data-inventory-search] input")?.focus();});
  view.addEventListener("click",e=>{if(!active())return;const b=e.target.closest("[data-inventory-reserve-remove],[data-inventory-reserve-edit],[data-inventory-reserve-cancel],[data-inventory-search-clear]");if(!b)return;
   if(b.hasAttribute("data-inventory-search-clear")){prefs().patch({query:""});draw();return;}
   if(b.hasAttribute("data-inventory-reserve-cancel")){editing=null;draw();return;}
   if(b.hasAttribute("data-inventory-reserve-edit")){editing=reserves(prefs().get().targets).find(x=>x.id===id(b.dataset.inventoryReserveEdit)&&x.purpose===b.dataset.reservePurpose)??null;draw();view.querySelector("[data-inventory-reserve-form] [name=target]")?.focus();return;}
   save({id:id(b.dataset.inventoryReserveRemove),purpose:b.dataset.reservePurpose,target:0});
  });
  view.addEventListener("change",e=>{if(!active())return;const el=e.target,v=el.value;if(el.matches("[data-inventory-reserve-scope]")&&["all","shortage","excess","unknown"].includes(v)){prefs().patch({scope:v});draw();view.querySelector("[data-inventory-reserve-scope]")?.focus({preventScroll:true});}else if(el.matches("[data-inventory-reserve-sort]")&&["name","shortage","cost","focus"].includes(v)){prefs().patch({sort:v});draw();view.querySelector("[data-inventory-reserve-sort]")?.focus({preventScroll:true});}});
 }
 return {catalog,reserves,edit,observation,review,categoryReview,loadedSearch,priorityReview,render,wire,categories,purposes};
})();
if(typeof module!=="undefined")module.exports=tornInventoryPlanner;
