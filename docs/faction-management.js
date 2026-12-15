"use strict";
// Shared header and session-only, account-scoped section navigation.
const tornFactionManagement=(()=>{
 const tabs=[["overview","Overview"],["roster","Roster"],["war-payout","War Payout"],["ledger","Faction Ledger"],["player-accounts","Player Accounts"]];
 let scope=null,selected="roster";
 function current(){
  const snap=tornGuideApi.factionAccess().snapshot;
  const k=snap?JSON.stringify([snap.owner,snap.faction,snap.connection]):null;
  if(k!==scope){scope=k;selected="roster";}
  return snap;
 }
 const refreshIcon='<svg class="refresh-symbol" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4.6L3 9m0-6v6h6"/><path d="M4 13a8 8 0 0 0 14.6 4.6L21 15m0 6v-6h-6"/></svg>';
 function render(){
  const snap=current();
  if(!snap)return '<header class="panel topic-header"><h1 id="topic-title" tabindex="-1">Faction Management</h1><p>Faction access unavailable.</p></header>';
  const header=(controls="",sectionBusy=false)=>{
   const access=tornGuideApi.factionAccess(),roster=["overview","roster"].includes(selected),war=selected==="war-payout";
   const attr=roster?"data-faction-check":war?"data-war-refresh":"data-ledger-refresh";
   const label=roster?"Check access and refresh roster":war?"Refresh war history and resume missing data":"Refresh balances";
   const busy=roster?!!access.busy:!!sectionBusy;
   const disabled=busy||(roster&&!tornGuideApi.isConnected());
   return '<div class="panel-heading faction-management-titlebar"><h1 id="topic-title" class="sr-only" tabindex="-1">Faction Management</h1><nav class="faction-management-nav" aria-label="Faction management sections">'+tabs.map(([id,label])=>'<button type="button" data-faction-section="'+id+'" '+(id===selected?'aria-current="page"':'')+'>'+label+'</button>').join("")+'</nav><div class="faction-management-actions">'+controls+'<button type="button" class="nice-refresh-button faction-management-refresh" '+attr+' title="'+label+'" aria-label="'+label+'" aria-busy="'+busy+'" '+(disabled?'disabled':'')+'>'+refreshIcon+'</button></div></div>';
  };
  const content=selected==="overview"?tornFactionRoster.renderOverview(header):selected==="war-payout"?tornWarSettlementUi.render(header):["ledger","player-accounts"].includes(selected)?tornFactionLedger.render(selected,header):tornFactionRoster.renderSection(header);
  return '<div data-faction-section-content class="faction-management-docked">'+content+'</div>';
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
