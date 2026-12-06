"use strict";
// Personal attacking workspace; never executes gameplay actions.
const tornAttackingGuide=(()=>{
 const M=tornAttackModel,tabs=[["overview","Overview"],["log","Attack Log"],["targets","Targets"],["equipment","Equipment & Perks"],["analytics","Analytics"]];
 const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const fmt=x=>typeof x==="number"&&Number.isFinite(x)?x.toLocaleString("en-US",{maximumFractionDigits:2}):"—";
 const time=x=>Number.isFinite(x)&&x>0?new Date(x).toISOString().slice(0,16).replace("T"," ")+" TCT":"Not yet observed";
 const defaults=()=>({direction:"all",scope:"all",result:"all",query:"",from:"",to:""});
 let owner=null,tab="overview",filters=defaults(),targets=[],page=0,notice="";
 const key=()=>String(tornGuideApi.state.identity?.id??"guest");
 function prefs(){
  const id=key();if(id===owner)return;owner=id;page=0;notice="";targets=[];filters=defaults();tab="overview";
  let p={};try{p=JSON.parse(localStorage.getItem("torn-guide:attacking-view:v1:"+id)||"{}")??{};}catch{}
  if(tabs.some(x=>x[0]===p.tab))tab=p.tab;
  for(const k of Object.keys(filters))if(typeof p.filters?.[k]==="string")filters[k]=p.filters[k].slice(0,120);
  try{const t=JSON.parse(localStorage.getItem("torn-guide:attacking-targets:v1:"+id)||"[]");if(Array.isArray(t))targets=t.filter(x=>Number.isSafeInteger(x?.id)&&x.id>0&&typeof x.note==="string").map(x=>({id:x.id,note:x.note.slice(0,500)}));}catch{}
 }
 function save(patch,filterPatch=null){
   if(key()!==owner)return false;
   return tornWorkspace.editStored("torn-guide:attacking-view:v1:"+owner,{},prior=>{
    if(!prior||typeof prior!=="object"||Array.isArray(prior))throw Error("Invalid preferences");
    const next={...prior,...patch};if(filterPatch)next.filters={...prior.filters,...filterPatch};return next;
   }).ok;
  }
 function saveTargets(edit){
   if(key()!==owner||!tornGuideApi.isConnected())return;
   const result=tornWorkspace.editStored("torn-guide:attacking-targets:v1:"+owner,[],prior=>{
    if(!Array.isArray(prior)||prior.some(x=>!Number.isSafeInteger(x?.id)||x.id<=0||typeof x.note!=="string"))throw Error("Invalid targets");
    return edit(prior);
   });
   if(result.ok){targets=result.value;notice="Saved locally.";}else notice="Browser storage unavailable or invalid; change not saved.";
  }
 function currentTab(){prefs();return tab;}
 const data=()=>tornGuideApi.isConnected()?tornGuideApi.attackView?.()??null:null;
 const rows=()=>data()?.record?.rows??[];
 const panel=(title,body)=>'<section class="panel"><div class="panel-heading"><h2>'+esc(title)+'</h2></div><div class="panel-content">'+body+'</div></section>';
 const metrics=p=>'<div class="attack-metrics">'+p.map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join("")+'</div>';
 const pairs=p=>'<dl class="home-stat-list">'+p.map(([k,v])=>'<div class="home-pair"><dt>'+esc(k)+'</dt><dd>'+esc(v??"—")+'</dd></div>').join("")+'</dl>';
 const table=(headers,body)=>'<div class="attack-table-wrap"><table class="job-special-table attack-table"><thead><tr>'+headers.map(x=>'<th scope="col">'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+body.map(cells=>'<tr>'+cells.map((x,i)=>'<td data-label="'+esc(headers[i])+'">'+x+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
 function status(){
  const v=data(),r=v?.record,errors=Object.entries(v?.errors??{}).map(([k,e])=>k+": "+e).join(" · ");
  if(!v)return '<p class="fine-print">Connect Torn API to view personal attacks. Detailed attack records require Limited access.</p>';
  if(!v.hydrated)return '<p class="fine-print">Restoring retained attack archive…</p>';
  return '<p class="fine-print" role="status">'+fmt(r.rows.length)+' retained records · '+M.dirs.map(k=>esc(k)+': '+esc(time(r.sources[k]?.headAt))+(r.sources[k]?.headAt&&Date.now()-r.sources[k].headAt>300000?" (stale)":"")).join(" · ")+(errors?" · "+esc(errors)+" · Last observations retained.":"")+(v.storageError?" · Browser archive unavailable; latest observations may only be in this session.":"")+'</p><p class="fine-print">Observed personal records only, not lifetime totals or verified complete history. Newest pages may omit attacks between refreshes.</p>';
 }
 function headline(list){
  const s=M.summary(list),v=data(),known=!!v?.record?.sources?.outgoing?.headAt||list.some(r=>r.direction==="outgoing"),inKnown=!!v?.record?.sources?.incoming?.headAt||list.some(r=>r.direction==="incoming");
  return metrics([["Outgoing attempts",known?fmt(s.outgoing):"—"],["Incoming attacks",inKnown?fmt(s.incoming):"—"],["Outgoing wins",known?fmt(s.won):"—"],["Outgoing losses",known?fmt(s.lost):"—"],["Respect gained",s.gainKnown?fmt(s.respectGain)+(s.gainKnown<s.outgoing?" + unknown":""):"—"],["Respect lost",s.lossKnown?fmt(s.respectLoss)+(s.lossKnown<s.incoming?" + unknown":""):"—"],["Win / attempt",s.winRate==null?"—":fmt(s.winRate)+"%"],["Ranked outgoing",known?fmt(s.ranked):"—"]]);
 }
 function readiness(){
  const d=tornGuideApi.state.data,b=d.bars?.bars??d.bars??{},s=d.battlestats?.battlestats??d.battlestats??{};
  const bar=x=>x?.current!=null&&x?.maximum!=null?fmt(x.current)+" / "+fmt(x.maximum):"—";
  return panel("Combat readiness",metrics([["Energy",bar(b.energy)],["Life",bar(b.life)],["Strength",fmt(s.strength)],["Defense",fmt(s.defense)],["Speed",fmt(s.speed)],["Dexterity",fmt(s.dexterity)]])+'<p class="fine-print">Bars observed '+esc(time(tornGuideApi.state.fetchedAt?.bars))+' · Stats observed '+esc(time(tornGuideApi.state.fetchedAt?.battlestats))+'</p>');
 }
 function overview(){return readiness()+panel("Personal attack overview",headline(rows())+status())+panel("Activity",'<p>Use Attack Log for individual records, Analytics for outcome comparisons, and Targets for your own saved notes.</p><p class="fine-print">Faction-wide ranked-war totals and payouts remain on War and Faction Management.</p>');}
 const opt=(values,current)=>values.map(([v,l])=>'<option value="'+esc(v)+'" '+(v===current?"selected":"")+'>'+esc(l)+'</option>').join("");
 const player=x=>x&&Number.isSafeInteger(x.id)&&x.id>0?'<a target="_blank" rel="noopener noreferrer" href="https://www.torn.com/profiles.php?XID='+x.id+'">'+esc(x.name??("#"+x.id))+'</a> <small>['+x.id+']</small>':"Unknown / hidden";
 const filtered=()=>M.filter(rows(),filters);
 function logRows(){
  const r=filtered(),pages=Math.max(1,Math.ceil(r.length/50));page=Math.max(0,Math.min(page,pages-1));
  return '<p class="fine-print">'+fmt(r.length)+' matching records · Page '+(page+1)+' of '+pages+'</p>'+(r.length?table(["Ended (TCT)","Direction","Opponent","Result","Type","Respect gained","Respect lost"],r.slice(page*50,(page+1)*50).map(x=>[esc(time(x.ended*1000)),esc(x.direction),player(x.direction==="outgoing"?x.defender:x.attacker),esc(x.result)+(x.interrupted?" · Interrupted":""),esc(M.type(x)),fmt(x.respectGain),fmt(x.respectLoss)])):'<p>No matching observed records.</p>')+'<div class="attack-actions"><button type="button" data-attack-page="-1" '+(page===0?"disabled":"")+'>Previous</button><button type="button" data-attack-page="1" '+(page>=pages-1?"disabled":"")+'>Next</button></div>';
 }
 function log(){
  const v=data(),r=v?.record,older=r&&M.dirs.some(k=>M.canOlder(r,k)),busy=tornGuideApi.state.loading;
  const results=[...new Set(rows().map(x=>x.result))].sort();
  const options=(k,a,label)=>'<label>'+label+'<select data-attack-filter="'+k+'">'+opt(a.map(x=>[x,x==="all"?"All":x]),filters[k])+'</select></label>';
  return panel("Attack history",status()+'<div class="attack-filters">'+options("direction",["all","outgoing","incoming"],"Direction")+options("scope",["all","Ranked war","Territory war","Raid","Other","Unknown"],"Type")+options("result",["all",...results],"Result")+'<label>Search<input type="search" data-attack-filter="query" value="'+esc(filters.query)+'" placeholder="Player, ID, result"></label><label>From (UTC)<input type="date" data-attack-filter="from" value="'+esc(filters.from)+'"></label><label>Through (UTC)<input type="date" data-attack-filter="to" value="'+esc(filters.to)+'"></label></div><div class="attack-actions"><button type="button" data-attack-clear>Clear filters</button><button type="button" data-attack-older '+(!older||busy?"disabled":"")+'>Load earlier attacks</button></div>'+(r&&M.dirs.some(k=>r.sources[k]?.olderBlocked)?'<p class="fine-print">A timestamp boundary could not be advanced safely; earlier history may remain unavailable.</p>':"")+'<div data-attack-results>'+logRows()+'</div>');
 }
 function targetPanel(){
  return panel("Saved targets",'<p class="fine-print">Manual in-game player bookmarks. No automatic scouting, attack execution, or estimated hidden battle stats.</p><form data-attack-target-form class="attack-target-form"><label>Player ID<input type="number" min="1" step="1" name="id" required></label><label>Notes<input name="note" maxlength="500" placeholder="Optional notes"></label><button type="submit">Save target</button></form><p role="status" class="fine-print">'+esc(notice)+'</p>'+(targets.length?table(["Player","Notes","Remove"],targets.map(x=>[player({id:x.id}),esc(x.note),'<button type="button" data-attack-remove="'+x.id+'" aria-label="Remove target '+x.id+'">Remove</button>'])):'<p>No saved targets.</p>'));
 }
 function equipment(){
  const d=tornGuideApi.state.data,e=d.equipment?.equipment??[],p=d.perks?.perks??d.perks??{};
  const eq=Array.isArray(e)?e:[];
  const perkRows=Object.entries(p).flatMap(([k,v])=>Array.isArray(v)?v.filter(x=>typeof x==="string").filter(x=>/attack|damage|accuracy|defen[cs]e|speed|dexterity|strength|life|weapon|armou?r|critical|stealth|hospital|mug|fight/i.test(x)).map(x=>[k,x]):[]);
  return panel("Equipped items",eq.length?table(["Item","Type","Mods","Ammo"],eq.map(x=>[esc(x.name??"Unknown"),esc(x.type??"—"),esc(Array.isArray(x.mods)?x.mods.map(m=>m.name).filter(Boolean).join(", ")||"—":"—"),esc(x.ammo?.type??"—")]))+'<p class="fine-print">Observed '+esc(time(tornGuideApi.state.fetchedAt?.equipment))+'</p>':'<p>Equipped items not yet available.</p>')+panel("Combat-related reported perks",perkRows.length?pairs(perkRows)+'<p class="fine-print">Text-filtered API perks; not a calculated combat multiplier.</p>':'<p>No matching perk descriptions loaded.</p>')+panel("Inventory and training",'<p><a href="#inventory">Inventory details and item valuation</a> · <a href="#stats">Battle stats and training planner</a></p>');
 }
 function analytics(){
  const list=filtered(),out=list.filter(x=>x.direction==="outgoing"),incoming=list.filter(x=>x.direction==="incoming"),keys=[...new Set(list.map(x=>x.result))].sort(),max=Math.max(1,...keys.map(k=>list.filter(r=>r.result===k).length));
  return panel("Observed performance",headline(list)+status()+'<p class="fine-print">Win rate uses confirmed wins divided by all observed outgoing attempts; assists and interrupted attacks are not wins. Actual Energy expenditure is not exposed by these attack records, so no assumed Energy total is shown.</p><p><button type="button" data-attack-tab="log">Edit attack filters</button> <button type="button" data-attack-clear>All records</button></p>')+panel("Outcome distribution",keys.length?'<div class="attack-outcomes">'+keys.map(k=>{const a=out.filter(r=>r.result===k).length,b=incoming.filter(r=>r.result===k).length;return '<div><strong>'+esc(k)+'</strong><div class="attack-bars"><span class="attack-out" style="width:'+100*a/max+'%"></span><span class="attack-in" style="width:'+100*b/max+'%"></span></div><small>'+a+' outgoing · '+b+' incoming</small></div>';}).join("")+'</div>':'<p>No observations for these filters.</p>')+panel("Ranked and other attacks",pairs(["Ranked war","Territory war","Raid","Other","Unknown"].map(k=>[k,fmt(list.filter(x=>M.type(x)===k).length)])));
 }
 function render(){
  prefs();const connected=tornGuideApi.isConnected(),busy=tornGuideApi.state.loading;
  const head='<div class="attacking-docked"><div class="panel-heading faction-management-titlebar"><h1 id="topic-title" class="sr-only" tabindex="-1">Attacking</h1><nav class="faction-management-nav" aria-label="Attacking sections">'+tabs.map(([id,label])=>'<button type="button" data-attack-tab="'+id+'" '+(id===tab?'aria-current="page"':"")+'>'+esc(label)+'</button>').join("")+'</nav><div class="faction-management-actions"><button type="button" class="nice-refresh-button faction-management-refresh" data-attack-refresh aria-label="Refresh attacking data" title="Refresh attacking data" '+(!connected||busy||tab==="targets"?"disabled":"")+'><svg class="refresh-symbol" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4.6L3 9m0-6v6h6M4 13a8 8 0 0 0 14.6 4.6L21 15m0 6v-6h-6"/></svg></button></div></div>';
  const content=!connected?panel("Connect your account","<p>Connect Torn API to view your personal attack records, equipment and notes. No gameplay actions are executed.</p>"):({overview,log,targets:targetPanel,equipment,analytics}[tab])();
  return head+'<div class="attacking-content">'+content+'</div></div>';
 }
 function wire(view){
  if(view.dataset.attackingBound)return;view.dataset.attackingBound="1";
  const draw=()=>{view.innerHTML=render()+tornToolsGuide.contextLinks("attacking");};
  const request=(route="attacking",force=false)=>{if(tornGuideApi.isConnected())void tornGuideApi.loadPage(route,force).catch(()=>{}).finally(()=>{if(location.hash==="#attacking")draw();});};
  function updateResults(){const e=view.querySelector("[data-attack-results]");if(e)e.innerHTML=logRows();}
  view.addEventListener("click",e=>{
   if(location.hash!=="#attacking"||key()!==owner)return;
   const b=e.target.closest("[data-attack-tab],[data-attack-refresh],[data-attack-page],[data-attack-clear],[data-attack-older],[data-attack-remove]");if(!b||b.disabled)return;
   if(b.dataset.attackTab&&tabs.some(x=>x[0]===b.dataset.attackTab)){tab=b.dataset.attackTab;save({tab});draw();view.querySelector('[data-attack-tab="'+tab+'"]')?.focus({preventScroll:true});if(tab!=="targets")request();}
   else if(b.hasAttribute("data-attack-refresh")){b.disabled=true;request("attacking",true);}
   else if(b.hasAttribute("data-attack-older")){b.disabled=true;request("attackHistory");}
   else if(b.hasAttribute("data-attack-clear")){filters=defaults();page=0;save({},filters);draw();}
   else if(b.dataset.attackPage){page+=Number(b.dataset.attackPage);updateResults();}
   else if(b.dataset.attackRemove&&tornGuideApi.isConnected()){saveTargets(prior=>prior.filter(x=>x.id!==Number(b.dataset.attackRemove)));draw();}
  });
  const change=e=>{if(location.hash!=="#attacking"||key()!==owner)return;const k=e.target.dataset.attackFilter;if(!Object.hasOwn(filters,k))return;filters[k]=String(e.target.value).slice(0,120);page=0;save({},{[k]:filters[k]});updateResults();};
  view.addEventListener("input",change);view.addEventListener("change",change);
  view.addEventListener("submit",e=>{if(location.hash!=="#attacking"||key()!==owner||!e.target.matches("[data-attack-target-form]")||!tornGuideApi.isConnected())return;e.preventDefault();const f=new FormData(e.target),id=Number(f.get("id")),note=String(f.get("note")??"").slice(0,500);if(!Number.isSafeInteger(id)||id<=0){notice="Enter a valid player ID.";draw();return;}saveTargets(prior=>[...prior.filter(x=>x.id!==id),{id,note}]);draw();});
 }
 return {render,wire,currentTab};
})();
