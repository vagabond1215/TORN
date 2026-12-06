"use strict";
// Shared navigation for activity workspaces, with device-local account preferences.
const tornWorkspace=(()=>{
 const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const panel=(title,body)=>'<section class="panel"><div class="panel-heading"><h2>'+esc(title)+'</h2></div><div class="panel-content">'+body+'</div></section>';
 function navigation(route,title,tabs,current,refresh=true){
  return '<div class="panel-heading faction-management-titlebar"><h1 id="topic-title" tabindex="-1" class="sr-only">'+esc(title)+'</h1><nav class="faction-management-nav" aria-label="'+esc(title)+' sections">'+tabs.map(([id,label])=>'<button type="button" data-workspace-route="'+route+'" data-workspace-tab="'+esc(id)+'" '+(id===current?'aria-current="page"':"")+'>'+esc(label)+'</button>').join("")+'</nav><div class="faction-management-actions"><button type="button" class="nice-refresh-button faction-management-refresh" data-workspace-refresh="'+route+'" aria-label="Refresh '+esc(title)+' data" title="Refresh '+esc(title)+' data" '+(!refresh?"disabled":"")+'><svg class="refresh-symbol" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4.6L3 9m0-6v6h6M4 13a8 8 0 0 0 14.6 4.6L21 15m0 6v-6h-6"/></svg></button></div></div>';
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
 return {navigation,preference,panel,esc,editStored};
})();
