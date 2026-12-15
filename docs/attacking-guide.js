"use strict";
// Personal attacking workspace; never executes gameplay actions.
const tornAttackingGuide=(()=>{
 const M=tornAttackModel,tabs=[["overview","Overview"],["log","Attack Log"],["targets","Targets"],["equipment","Equipment & Perks"],["analytics","Analytics"]];
 const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const fmt=x=>typeof x==="number"&&Number.isFinite(x)?x.toLocaleString("en-US",{maximumFractionDigits:2}):"—";
 const time=x=>Number.isFinite(x)&&x>0?(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(x,false,true):"Not yet observed";
 const defaults=()=>({direction:"all",scope:"all",result:"all",query:"",from:"",to:""});
 const targetDefaults=()=>({query:"",category:"all",priority:"all",status:"all"});
 let owner=null,tab="overview",filters=defaults(),targets=[],page=0,notice="",targetFilters=targetDefaults(),editing=null,targetPage=0;
 const key=()=>String(tornGuideApi.state.identity?.id??"guest");
 function prefs(){
  const id=key();if(id===owner)return;owner=id;page=0;notice="";targets=[];filters=defaults();targetFilters=targetDefaults();editing=null;targetPage=0;tab="overview";
  let p={};try{p=JSON.parse(localStorage.getItem("torn-guide:attacking-view:v1:"+id)||"{}")??{};}catch{}
  if(tabs.some(x=>x[0]===p.tab))tab=p.tab;
  for(const k of Object.keys(filters))if(typeof p.filters?.[k]==="string")filters[k]=p.filters[k].slice(0,120);
  for(const k of Object.keys(targetFilters))if(typeof p.targetFilters?.[k]==="string")targetFilters[k]=p.targetFilters[k].slice(0,120);
  try{const t=JSON.parse(localStorage.getItem("torn-guide:attacking-targets:v1:"+id)||"[]");if(Array.isArray(t))targets=t.map(M.targetView).filter(Boolean);}catch{}
 }
 function save(patch,filterPatch=null){
   if(key()!==owner)return false;
   return tornWorkspace.editStored("torn-guide:attacking-view:v1:"+owner,{},prior=>{
    if(!prior||typeof prior!=="object"||Array.isArray(prior))throw Error("Invalid preferences");
    const next={...prior,...patch};if(filterPatch)next.filters={...prior.filters,...filterPatch};if(patch.targetFilters)next.targetFilters={...prior.targetFilters,...patch.targetFilters};return next;
   }).ok;
  }
 function saveTargets(edit){
   if(key()!==owner||!tornGuideApi.isConnected())return false;
   const result=tornWorkspace.editStored("torn-guide:attacking-targets:v1:"+owner,[],prior=>{
    if(!Array.isArray(prior)||prior.some(x=>!Number.isSafeInteger(x?.id)||x.id<=0||typeof x.note!=="string"))throw Error("Invalid targets");
    return edit(prior);
   });
   if(result.ok){targets=result.value.map(M.targetView).filter(Boolean);notice="Saved locally.";return true;}notice="Browser storage unavailable or invalid; change not saved.";return false;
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
  return '<p class="fine-print">'+fmt(r.rows.length)+' retained records</p>'+M.dirs.map(k=>{const q=r.sources[k];return tornWorkspace.sourceStatus(k==="incoming"?"Incoming attacks":"Outgoing attacks",{at:q?.headAt,error:v.errors?.[k],maxAge:300000,coverage:"bounded"})+tornWorkspace.archiveCoverage({headAt:q?.headAt,more:q?.headMore,done:q?.olderDone,blocked:q?.olderBlocked,count:r.rows.filter(x=>x.direction===k).length});}).join("")+(v.storageError?'<p class="fine-print">Browser archive unavailable; latest observations may only be in this session.</p>':"")+'<p class="fine-print">Observed personal records only, not lifetime totals or verified complete history. Newest pages may omit attacks between refreshes.</p>';
 }
 function headline(list){
  const s=M.summary(list),v=data(),known=!!v?.record?.sources?.outgoing?.headAt||list.some(r=>r.direction==="outgoing"),inKnown=!!v?.record?.sources?.incoming?.headAt||list.some(r=>r.direction==="incoming");
  return metrics([["Outgoing attempts",known?fmt(s.outgoing):"—"],["Incoming attacks",inKnown?fmt(s.incoming):"—"],["Outgoing wins",known?fmt(s.won):"—"],["Outgoing losses",known?fmt(s.lost):"—"],["Respect gained",s.gainKnown?fmt(s.respectGain)+(s.gainKnown<s.outgoing?" + unknown":""):"—"],["Respect lost",s.lossKnown?fmt(s.respectLoss)+(s.lossKnown<s.incoming?" + unknown":""):"—"],["Win / attempt",s.winRate==null?"—":fmt(s.winRate)+"%"],["Ranked outgoing",known?fmt(s.ranked):"—"]]);
 }
 function readiness(){
  const d=tornGuideApi.state.data,b=d.bars?.bars??d.bars??{},s=d.battlestats?.battlestats??d.battlestats??{};
  const bar=x=>x?.current!=null&&x?.maximum!=null?fmt(x.current)+" / "+fmt(x.maximum):"—";
  return panel("Combat readiness",metrics([["Energy",bar(b.energy)],["Life",bar(b.life)],["Strength",fmt(s.strength)],["Defense",fmt(s.defense)],["Speed",fmt(s.speed)],["Dexterity",fmt(s.dexterity)]])+tornWorkspace.apiSource("Bars","bars")+tornWorkspace.apiSource("Battle stats","battlestats")+'<p class="fine-print">'+(!Number.isFinite(b.energy?.current)?"Refresh energy before planning.":b.energy.current===0?"No energy in observed snapshot; check regeneration.":"Check energy against scheduled training and war commitments.")+' '+(!Number.isFinite(b.life?.current)||!Number.isFinite(b.life?.maximum)?"Life not verified.":b.life.current<b.life.maximum?"Observed life below maximum; check recovery.":"Life full at observation; opponent and status still matter.")+'</p><div class="attack-actions"><a href="#calendar">Review commitments</a><a href="#stats">Training plan</a><button type="button" data-attack-tab="equipment">Review equipment</button></div>');
 }
 function overview(){return readiness()+panel("Personal attack overview",headline(rows())+status())+panel("Activity",'<div class="attack-actions"><button type="button" data-attack-tab="targets">Review saved targets</button><button type="button" data-attack-tab="analytics">Compare encounters</button><button type="button" data-attack-tab="log">Inspect attack log</button></div><p class="fine-print">Faction-wide ranked-war totals and payouts remain on War and Faction Management.</p>');}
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
 function targetResults(){
  const list=M.targetFilter(targets,targetFilters),pages=Math.max(1,Math.ceil(list.length/30));targetPage=Math.max(0,Math.min(targetPage,pages-1));
  const encounters=new Map(M.opponents(rows()).map(x=>[x.id,x]));
  const body=list.slice(targetPage*30,(targetPage+1)*30).map(x=>{
   const g=encounters.get(x.id),identity=player({id:x.id,name:g?.name??null});
   return [identity+(x.label?'<small class="attack-target-label">'+esc(x.label)+'</small>':""),esc(x.category),esc(x.priority)+" · "+esc(x.status),x.note?'<details><summary>Notes</summary><p class="attack-target-note">'+esc(x.note)+'</p></details>':"—",g?esc(time(g.last.ended*1000))+'<small class="attack-target-label">'+esc(g.last.direction+" · "+g.last.result)+' · '+g.outgoing+' outgoing / '+g.incoming+' incoming</small>':"No retained match",'<div class="attack-actions"><button type="button" data-attack-edit="'+x.id+'">Edit</button><button type="button" data-attack-remove="'+x.id+'" aria-label="Remove target '+x.id+'">Remove</button></div>'];
  });
  return '<p class="fine-print">'+list.length+' matching / '+targets.length+' saved · Page '+(targetPage+1)+' / '+pages+'</p>'+(body.length?table(["Player / label","Category","Priority / review","Notes","Latest retained encounter (TCT)","Actions"],body):'<p>No matching saved targets.</p>')+'<div class="attack-actions"><button type="button" data-attack-target-page="-1" '+(targetPage===0?"disabled":"")+'>Previous</button><button type="button" data-attack-target-page="1" '+(targetPage>=pages-1?"disabled":"")+'>Next</button></div>';
 }
 function targetPanel(){
  const entry=targets.find(x=>x.id===editing),t=entry??{id:"",label:"",category:"General",priority:"Normal",status:"To review",note:""};
  const select=(name,label,values,value,attr="name")=>'<label>'+label+'<select '+attr+'="'+name+'">'+opt(values.map(x=>[x,x==="all"?"All":x]),value)+'</select></label>';
  const form='<form data-attack-target-form class="attack-target-form"><label>Player ID<input type="number" min="1" step="1" name="id" value="'+esc(t.id)+'" '+(entry?"readonly":"")+' required></label><label>Personal label<input name="label" maxlength="80" value="'+esc(t.label)+'"></label>'+select("category","Category",M.targetCategories,t.category)+select("priority","Priority",M.targetPriorities,t.priority)+select("status","Review status",M.targetStatuses,t.status)+'<label class="attack-note-field">Notes<textarea name="note" maxlength="500" rows="2">'+esc(t.note)+'</textarea></label><button type="submit">'+(entry?"Save changes":"Save target")+'</button>'+(entry?'<button type="button" data-attack-cancel-edit>Cancel</button>':"")+'</form>';
  const controls='<div class="attack-filters"><label>Search<input type="search" data-attack-target-filter="query" value="'+esc(targetFilters.query)+'" placeholder="ID, label or note"></label>'+select("category","Category",["all",...M.targetCategories],targetFilters.category,"data-attack-target-filter")+select("priority","Priority",["all",...M.targetPriorities],targetFilters.priority,"data-attack-target-filter")+select("status","Review",["all",...M.targetStatuses],targetFilters.status,"data-attack-target-filter")+'</div>';
  return panel("Saved targets",metrics([["Saved",fmt(targets.length)],["To review",fmt(targets.filter(x=>x.status==="To review").length)],["On hold",fmt(targets.filter(x=>x.status==="Hold").length)]])+'<p class="fine-print">Personal in-game bookmarks, categories and review priorities are manual. Retained encounters may be incomplete and are not current intelligence.</p><details class="attack-target-editor" '+(entry||!targets.length?"open":"")+'><summary><strong>'+(entry?"Edit target #"+entry.id:"Add a target")+'</strong></summary>'+form+'</details><p role="status" class="fine-print">'+esc(notice)+'</p>'+controls+'<div data-attack-target-results>'+targetResults()+'</div><details class="attack-target-editor"><summary><strong>External intelligence resources</strong></summary><p>Optional manual links: <a href="https://ffscouter.com/" target="_blank" rel="noopener noreferrer">FFScouter</a> · <a href="https://torn-intel.com/" target="_blank" rel="noopener noreferrer">Torn Intel</a> · <a href="https://www.tornstats.com/" target="_blank" rel="noopener noreferrer">Torn Stats</a>.</p><p class="fine-print">No provider requests or credential sharing occur here. Provider estimates and spy records require separate authorization and verification. Open Attack Log to load retained personal history.</p></details>');
 }
 function equipment(){
  const d=tornGuideApi.state.data,p=d.perks?.perks??d.perks??{},eq=M.equipmentRows(d.equipment);
  const perkRows=Object.entries(p).flatMap(([k,v])=>Array.isArray(v)?v.filter(x=>typeof x==="string").filter(x=>/attack|damage|accuracy|defen[cs]e|speed|dexterity|strength|life|weapon|armou?r|critical|stealth|hospital|mug|fight/i.test(x)).map(x=>[k,x]):[]);
  return panel("Equipped items",tornWorkspace.apiSource("Equipment","equipment")+(eq?.length?table(["Item / type","Damage","Accuracy","Armor","Quality","Mods / ammo"],eq.map(x=>[esc(x.name??"Unknown")+'<small class="attack-target-label">'+esc(x.type??"Unknown type")+'</small>',fmt(x.damage),fmt(x.accuracy),fmt(x.armor),fmt(x.quality),esc(x.mods===null?"Mods unknown":x.mods.join(", ")||"No mods reported")+'<small class="attack-target-label">'+esc(x.ammo??"Ammo not reported")+'</small>'])):eq?'<p>No equipped items reported in the observation.</p>':'<p>Equipped items not yet available.</p>')+'<p class="fine-print">Reported individual-item ratings only. Unknown is not zero; weapon and armor values are not interchangeable. Use Inventory details for individual gear and market comparisons.</p><div class="attack-actions"><a href="#inventory">Compare inventory equipment</a><a href="#stats">Battle stats and training</a></div>')+panel("Combat-related reported perks",tornWorkspace.apiSource("Perks","perks")+(perkRows.length?'<details open><summary>'+perkRows.length+' matching reported perks</summary>'+pairs(perkRows)+'</details><p class="fine-print">Text-filtered API perks; not a calculated combat multiplier.</p>':'<p>No matching perk descriptions loaded.</p>'));
 }
 function opponentMarkup(list){
  const groups=M.opponents(list),shown=groups.slice(0,25);
  return groups.length?table(["Opponent","Outgoing","Incoming","Confirmed wins","Losses","Latest (TCT)"],shown.map(g=>[player({id:g.id,name:g.name}),fmt(g.outgoing),fmt(g.incoming),fmt(g.wins),fmt(g.losses),esc(time(g.last.ended*1000))]))+'<p class="fine-print">Top '+shown.length+' of '+groups.length+' groups by encounter count, using current filters. Hidden opponents grouped as unknown. Wins here require explicit non-interrupted evidence; historical encounters are not current opponent strength.</p>':'<p>No matching opponent observations.</p>';
 }
 function analytics(){
  const list=filtered(),out=list.filter(x=>x.direction==="outgoing"),incoming=list.filter(x=>x.direction==="incoming"),keys=[...new Set(list.map(x=>x.result))].sort(),max=Math.max(1,...keys.map(k=>list.filter(r=>r.result===k).length));
  return panel("Observed performance",headline(list)+status()+'<p class="fine-print">Win rate uses confirmed wins divided by all observed outgoing attempts; assists and interrupted attacks are not wins. Actual Energy expenditure is not exposed by these attack records, so no assumed Energy total is shown.</p><p><button type="button" data-attack-tab="log">Edit attack filters</button> <button type="button" data-attack-clear>All records</button></p>')+panel("Outcome distribution",keys.length?'<div class="attack-outcomes">'+keys.map(k=>{const a=out.filter(r=>r.result===k).length,b=incoming.filter(r=>r.result===k).length;return '<div><strong>'+esc(k)+'</strong><div class="attack-bars"><span class="attack-out" style="width:'+100*a/max+'%"></span><span class="attack-in" style="width:'+100*b/max+'%"></span></div><small>'+a+' outgoing · '+b+' incoming</small></div>';}).join("")+'</div>':'<p>No observations for these filters.</p>')+panel("Opponent comparisons",opponentMarkup(list))+panel("Ranked and other attacks",pairs(["Ranked war","Territory war","Raid","Other","Unknown"].map(k=>[k,fmt(list.filter(x=>M.type(x)===k).length)])));
 }
 function render(){
  prefs();const connected=tornGuideApi.isConnected(),busy=tornGuideApi.state.loading;
  const head='<div class="attacking-docked"><div class="panel-heading faction-management-titlebar"><h1 id="topic-title" class="sr-only" tabindex="-1">Attacking</h1><nav class="faction-management-nav" aria-label="Attacking sections">'+tabs.map(([id,label])=>'<button type="button" data-attack-tab="'+id+'" '+(id===tab?'aria-current="page"':"")+'>'+esc(label)+'</button>').join("")+'</nav><div class="faction-management-actions">'+tornWorkspace.refreshButton("Attacking","data-attack-refresh",{connected,busy,allowed:tab!=="targets"})+'</div></div>';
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
   const b=e.target.closest("[data-attack-tab],[data-attack-refresh],[data-attack-page],[data-attack-clear],[data-attack-older],[data-attack-remove],[data-attack-edit],[data-attack-cancel-edit],[data-attack-target-page]");if(!b||b.disabled)return;
   if(b.dataset.attackTab&&tabs.some(x=>x[0]===b.dataset.attackTab)){tab=b.dataset.attackTab;save({tab});draw();view.querySelector('[data-attack-tab="'+tab+'"]')?.focus({preventScroll:true});if(tab!=="targets")request();}
   else if(b.hasAttribute("data-attack-refresh")){tornWorkspace.beginRefresh(b);request("attacking",true);}
   else if(b.hasAttribute("data-attack-older")){b.disabled=true;request("attackHistory");}
   else if(b.hasAttribute("data-attack-clear")){filters=defaults();page=0;save({},filters);draw();}
   else if(b.dataset.attackPage){page+=Number(b.dataset.attackPage);updateResults();}
   else if(b.dataset.attackEdit&&tornGuideApi.isConnected()){editing=Number(b.dataset.attackEdit);notice="";draw();view.querySelector('[data-attack-target-form] input[name="label"]')?.focus({preventScroll:true});}
   else if(b.hasAttribute("data-attack-cancel-edit")){editing=null;notice="";draw();}
   else if(b.dataset.attackTargetPage){targetPage+=Number(b.dataset.attackTargetPage);updateTargetResults();}
   else if(b.dataset.attackRemove&&tornGuideApi.isConnected()){const id=Number(b.dataset.attackRemove);if(saveTargets(prior=>prior.filter(x=>x.id!==id))&&editing===id)editing=null;draw();}
  });
  function updateTargetResults(){const e=view.querySelector("[data-attack-target-results]");if(e)e.innerHTML=targetResults();}
  const targetChange=e=>{if(location.hash!=="#attacking"||key()!==owner)return;const k=e.target.dataset.attackTargetFilter;if(!Object.hasOwn(targetFilters,k))return;targetFilters[k]=String(e.target.value).slice(0,120);targetPage=0;save({targetFilters:{[k]:targetFilters[k]}});updateTargetResults();};
  view.addEventListener("input",targetChange);view.addEventListener("change",targetChange);
  const change=e=>{if(location.hash!=="#attacking"||key()!==owner)return;const k=e.target.dataset.attackFilter;if(!Object.hasOwn(filters,k))return;filters[k]=String(e.target.value).slice(0,120);page=0;save({},{[k]:filters[k]});updateResults();};
  view.addEventListener("input",change);view.addEventListener("change",change);
  view.addEventListener("submit",e=>{if(location.hash!=="#attacking"||key()!==owner||!e.target.matches("[data-attack-target-form]")||!tornGuideApi.isConnected())return;e.preventDefault();const f=new FormData(e.target),id=Number(f.get("id")),entry=M.targetView({id,note:String(f.get("note")??""),label:String(f.get("label")??""),category:f.get("category"),priority:f.get("priority"),status:f.get("status")});if(!entry||editing!==null&&editing!==id){notice="Enter a valid player ID.";draw();return;}
   if(editing===null&&targets.some(x=>x.id===id)){editing=id;notice="Target already saved. Review existing details before editing.";draw();return;}
   if(saveTargets(prior=>{const existing=prior.find(x=>x.id===id);if(editing===null&&existing)throw Error("Target already saved in another tab");if(editing!==null&&!existing)throw Error("Target removed in another tab");return [...prior.filter(x=>x.id!==id),{...existing,...entry}];})){editing=null;targetPage=0;}draw();});
 }
 return {render,wire,currentTab};
})();
