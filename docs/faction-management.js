"use strict";
// Shared header and session-only, account-scoped section navigation.
const tornFactionManagement=(()=>{
 const tabs=[["roster","Roster"],["war-payout","War Payout"],["ledger","Faction Ledger"],["player-accounts","Player Accounts"]];
 let scope=null,selected="roster";
 function current(){
  const snap=tornGuideApi.factionAccess().snapshot;
  const k=snap?JSON.stringify([snap.owner,snap.faction,snap.connection]):null;
  if(k!==scope){scope=k;selected="roster";}
  return snap;
 }
 function render(){
  const snap=current();
  const header='<header class="panel topic-header"><h1 id="topic-title" tabindex="-1">Faction Management</h1><p>'+(snap?'Own faction #'+snap.faction+' · leadership review workspace':'Faction access unavailable.')+'</p></header>';
  if(!snap)return header;
  const nav='<nav class="panel faction-management-nav" aria-label="Faction management sections">'+tabs.map(([id,label])=>'<button type="button" data-faction-section="'+id+'" '+(id===selected?'aria-current="page"':'')+'>'+label+'</button>').join("")+'</nav>';
  return nav+header+'<div data-faction-section-content>'+(selected==="war-payout"?tornWarSettlementUi.render():["ledger","player-accounts"].includes(selected)?tornFactionLedger.render(selected):tornFactionRoster.renderSection())+'</div>';
 }
 function wire(view){
  tornFactionRoster.wire(view);tornWarSettlementUi.wire(view);tornFactionLedger.wire(view);
  if(view.dataset.factionManagementBound)return;
  view.dataset.factionManagementBound="1";
  view.addEventListener("click",e=>{
   if(location.hash!=="#faction-management"||!current())return;
   const b=e.target.closest("[data-faction-section]");
   if(!b||!tabs.some(([id])=>id===b.dataset.factionSection)||selected===b.dataset.factionSection)return;
   selected=b.dataset.factionSection;
   view.innerHTML=render();
   view.querySelector('[data-faction-section="'+selected+'"]')?.focus({preventScroll:true});
  });
 }
 return {render,wire};
})();
