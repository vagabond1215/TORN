"use strict";
// Shared navigation for activity workspaces, with device-local account preferences.
const tornWorkspace=(()=>{
 const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const panel=(title,body)=>'<section class="panel"><div class="panel-heading"><h2>'+esc(title)+'</h2></div><div class="panel-content">'+body+'</div></section>';
 const refreshIcon='<svg class="refresh-symbol" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4.6L3 9m0-6v6h6M4 13a8 8 0 0 0 14.6 4.6L21 15m0 6v-6h-6"/></svg>';
 function refreshState(title,{connected=true,busy=false,allowed=true,localBusy=false}={}){
  const refreshing=connected&&allowed&&(busy||localBusy);
  return {disabled:!connected||!allowed||refreshing,busy:refreshing,label:!connected?"Connect Torn API to refresh "+title:!allowed?"No live refresh on this section":refreshing?"Refreshing "+title+" data":"Refresh "+title+" data"};
 }
 function refreshButton(title,attribute,options={}){
  const r=refreshState(title,options);
  return '<button type="button" class="nice-refresh-button faction-management-refresh" '+attribute+' data-guide-refresh-title="'+esc(title)+'" data-guide-refresh-allowed="'+(options.allowed!==false)+'" data-guide-refresh-local="'+Boolean(options.localBusy)+'" aria-label="'+esc(r.label)+'" title="'+esc(r.label)+'" aria-busy="'+r.busy+'" '+(r.disabled?'disabled':'')+'>'+refreshIcon+'</button>';
 }
 function syncRefreshButtons(root,connected,busy){
  for(const el of root.querySelectorAll("[data-guide-refresh-title]")){
   const r=refreshState(el.dataset.guideRefreshTitle,{connected,busy,allowed:el.dataset.guideRefreshAllowed==="true",localBusy:el.dataset.guideRefreshLocal==="true"});
   el.disabled=r.disabled;el.title=r.label;el.setAttribute("aria-label",r.label);el.setAttribute("aria-busy",String(r.busy));
  }
 }
 function beginRefresh(el){
  el.disabled=true;el.setAttribute("aria-busy","true");
  if(el.dataset.guideRefreshTitle){const label="Refreshing "+el.dataset.guideRefreshTitle+" data";el.title=label;el.setAttribute("aria-label",label);}
 }
 function navigation(route,title,tabs,current,options={}){
  const o=typeof options==="boolean"?{allowed:options}:options;
  return '<div class="panel-heading faction-management-titlebar"><h1 id="topic-title" tabindex="-1" class="sr-only">'+esc(title)+'</h1><nav class="faction-management-nav" aria-label="'+esc(title)+' sections">'+tabs.map(([id,label])=>'<button type="button" data-workspace-route="'+esc(route)+'" data-workspace-tab="'+esc(id)+'" '+(id===current?'aria-current="page"':"")+'>'+esc(label)+'</button>').join("")+'</nav><div class="faction-management-actions">'+refreshButton(title,'data-workspace-refresh="'+esc(route)+'"',o)+'</div></div>';
 }
 // An observation timestamp describes evidence, not a successful latest
 // request or proof that the payload is complete. Never call unknown zero.
 function observation({connected=true,at,error,cached=false,maxAge,coverage,failure,count,total,pages,now=Date.now()}={}){
  const known=Number.isFinite(at)&&at>0&&at<=now;
  const stale=known&&Number.isFinite(maxAge)&&maxAge>0&&now-at>=maxAge;
  if(!connected)return {state:"disconnected",label:"Connect Torn API"};
  const labels=[];
  if(known)labels.push("Observed "+(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(at,false,true));
  else labels.push("Not yet observed");
  if(known&&cached)labels.push("Restored cache");
  if(stale)labels.push("Stale");
  if(known&&coverage==="fields")labels.push("Validated required fields");
  if(known&&coverage==="page-end")labels.push("Pagination end reached");
  if(known&&coverage==="partial")labels.push("Partial observation");
  if(known&&coverage==="bounded")labels.push("Bounded collection; completeness not established");
  if(known&&coverage==="unknown")labels.push("Completeness not established");
  if(known&&["page-end","partial"].includes(coverage)&&Number.isSafeInteger(count)&&count>=0){
   labels.push(count+" collected "+(count===1?"row":"rows")+(Number.isSafeInteger(total)&&total>=count?" / "+total+" reported":"")+(Number.isSafeInteger(pages)&&pages>0?" across "+pages+" "+(pages===1?"page":"pages"):""));
  }
  if(error){
   labels.push(known?"Refresh failed; previous observation retained":"Refresh failed; no observation available");
   const reason={permission:"Access restricted",authentication:"Authentication failed",backoff:"API cooldown", "invalid-response":"Invalid or incomplete response"}[failure];
   if(reason)labels.push(reason);
  }
  return {state:error?"error":!known?"unknown":coverage==="partial"?"partial":stale?"stale":cached?"cached":"observed",label:labels.join(" · ")};
 }
 function sourceStatus(label,options){
  const r=observation(options);
  return '<p class="fine-print workspace-source" data-source-state="'+r.state+'"><strong>'+esc(label)+':</strong> '+esc(r.label)+(options?.connected!==false&&options?.error?'<span class="workspace-source-detail"> · '+esc(options.error)+'</span>':"")+'</p>';
 }
 function apiSource(label,key,maxAge){
  const s=tornGuideApi.state,m=tornGuideApi.sourceInfo?.(key)??{at:s.fetchedAt?.[key],error:s.errors?.[key],cached:!!s.cachedSources?.[key]};
  return sourceStatus(label,{...m,connected:tornGuideApi.isConnected(),maxAge:maxAge??tornGuideApi.TTL?.[key]});
 }
 // An older-page boundary is not evidence that newer observations are gap-free.
 function archiveCoverage({headAt,more,done,blocked,count}={}){
  const parts=[];
  if(Number.isSafeInteger(count)&&count>=0)parts.push(count+" retained "+(count===1?"record":"records"));
  if(!headAt)parts.push("Latest page not yet observed");
  else if(more===true)parts.push("Latest page has more results");
  else if(more===false)parts.push("Latest page reports no continuation");
  if(blocked===true)parts.push("Older collection stopped at a non-advancing boundary");
  else if(done===true)parts.push("Older pagination end reached");
  else if(headAt)parts.push("Older coverage not exhausted");
  parts.push("Gaps may remain; not a complete lifetime history.");
  return '<p class="fine-print workspace-source">'+esc(parts.join(" · "))+'</p>';
 }
 function preference(route,tabs,initial){
  let owner=null,value={},pending=[];
  const currentOwner=()=>String(tornGuideApi.state.identity?.id??"guest");
  const key=()=> "torn-guide:workspace:v1:"+route+":"+owner;
  function read(){
   const raw=localStorage.getItem(key());
   try{const v=JSON.parse(raw||"{}");return v&&typeof v==="object"&&!Array.isArray(v)?v:{};}catch{return {};}
  }
  function normalize(v){return tabs.some(x=>x[0]===v.tab)?v:{...v,tab:initial.tab};}
  function get(){
   const id=currentOwner();if(id!==owner){owner=id;pending=[];value={...initial};try{value={...value,...read()};}catch{}value=normalize(value);}
   return value;
  }
  function update(edit){
   get();
   const local=edit(value);value=normalize({...value,...local});pending.push(edit);
   // Replay explicit operations against the latest disk record, not the
   // stale local snapshot. Operations must be pure and capture user intent.
   try{
    let next=normalize({...initial,...read()}),changed={};
    for(const op of pending){const p=op(next);next=normalize({...next,...p});for(const k of Object.keys(p))changed[k]=next[k];}
    localStorage.setItem(key(),JSON.stringify(next));pending=[];value=normalize({...value,...changed});return true;
   }catch{return false;}
  }
  function patch(p){return update(()=>p);}
  return {get,patch,update};
 }
 // Read the latest record and apply only the caller's explicit edit. Invalid JSON or storage errors do not overwrite existing data.
 function editStored(key,fallback,edit,storage=localStorage){
  try{
   const raw=storage.getItem(key);
   const prior=raw===null?fallback:JSON.parse(raw);
   const next=edit(prior);
   storage.setItem(key,JSON.stringify(next));
   return {ok:true,value:next};
  }catch{return {ok:false};}
 }
 return {navigation,preference,panel,esc,editStored,refreshState,refreshButton,syncRefreshButtons,beginRefresh,observation,sourceStatus,apiSource,archiveCoverage};
})();
