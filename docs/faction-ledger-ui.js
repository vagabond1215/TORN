"use strict";
// Session draft only: existing Faction Ledger remains canonical. Never book transactions here.
const tornFactionLedger=(()=>{
 const M=tornFactionLedgerModel,esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const fmt=x=>x===null||x===undefined?"—":Number(x).toLocaleString("en-US"),money=x=>x===null||x===undefined?"—":(x<0?"−$":"$")+fmt(Math.abs(x));
 let scope=null,seq=0,snapshot=null,checked=null,busy=false,next=0,requested=true,status="",query="",newName="",accountError="",accounts=[];
 const defaults=()=>["Armory","Xanax","Events"].map(name=>({name,value:"0"}));
 function current(){
  const a=tornGuideApi.factionAccess(),s=a.snapshot,valid=s&&!a.stale&&Array.isArray(s.rows);
  const k=valid?JSON.stringify([s.owner,s.faction,s.connection]):null;
  if(scope!==k){scope=k;seq++;snapshot=null;checked=null;busy=false;next=0;requested=true;status="";query="";newName="";accountError="";accounts=defaults();}
  return valid?s:null;
 }
 const mounted=()=>location.hash==="#faction-management"?document.querySelector("[data-ledger-workspace]"):null;
 const table=(heads,rows)=>'<div class="faction-table-scroll"><table class="faction-table ledger-table"><thead><tr>'+heads.map(x=>'<th>'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
 function allocation(){
  try{const rows=accounts.map(x=>{const n=M.parseMoney(x.value);if(n===null)throw Error("Enter whole-dollar earmarks.");return {name:x.name,amount:n};});return {...M.earmarks(snapshot?.liquid??null,rows),error:""};}
  catch(e){return {reserved:null,general:null,error:e.message};}
 }
 const stat=(label,value)=>'<div><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>';
 function totals(){
  const a=allocation(),s=snapshot;
  return '<div class="war-values">'+stat("Total vault",money(s?.vault))+stat("Player balances (net)",money(s?.netMembers))+stat("Faction funds (net)",money(s?.factionMoney))+stat("Available faction cash",money(s?.liquid))+'</div><p class="ledger-status" role="status">'+esc(status||(checked?"Torn balance snapshot · "+new Date(checked).toISOString().replace("T"," ").slice(0,19)+" TCT":"Awaiting faction balance snapshot"))+(s?.missing?" · "+s.missing+" roster balances missing; available funds unknown.":"")+'</p><p class="ledger-status" data-ledger-allocation-status>'+esc(a.error||"Earmarked: "+money(a.reserved)+" · General: "+money(a.general))+'</p>';
 }
 function accountRows(){
  const a=allocation();
  return table(["Account","Earmarked amount",""],[...accounts.map((x,i)=>['<strong>'+esc(x.name)+'</strong>','<input aria-label="Earmarked amount" inputmode="numeric" data-ledger-amount="'+i+'" value="'+esc(x.value)+'">','<button type="button" data-ledger-remove="'+i+'" aria-label="Remove earmark" '+(M.parseMoney(x.value)===0?"":"disabled")+' title="Only zero-value draft accounts can be removed">×</button>']),["General (unallocated)",'<strong data-ledger-general>'+money(a.general)+'</strong>',""]]);
 }
 function players(){
  const q=query.trim().toLowerCase(),rows=snapshot?.members??[];
  return table(["Player [ID]","Status","Money","Points"],rows.filter(x=>!q||x.name?.toLowerCase().includes(q)||String(x.id).includes(q)).map(x=>[esc(x.name??x.id)+' <small>['+x.id+']</small>',x.current?"Member":"Former member",money(x.money),fmt(x.points)]))+(snapshot?"":'<p class="ledger-status">No verified player balances yet.</p>');
 }
 function render(){
  if(!current())return '<section class="panel"><div class="panel-heading"><h2>Ledger</h2></div><div class="panel-content">Verified faction access and roster required.</div></section>';
  return '<section class="panel ledger-workspace" data-ledger-workspace><div class="panel-heading ledger-heading"><h2>Faction funds</h2><button type="button" data-ledger-refresh '+(busy?"disabled":"")+'>Refresh balances</button></div><div class="panel-content"><div data-ledger-totals>'+totals()+'</div><div class="ledger-heading"><h3>Accounts / earmarks</h3><div class="ledger-add-account"><input aria-label="New account name" data-ledger-new-name maxlength="60" placeholder="New account name" value="'+esc(newName)+'"><button type="button" data-ledger-add>Add account</button></div></div><p class="ledger-status" data-ledger-account-error role="status">'+esc(accountError)+'</p><div data-ledger-accounts>'+accountRows()+'</div><p class="ledger-status">Local session draft only. General is remaining available cash after earmarks; player funds are reserved. Shared Ledger accounts are not connected.</p></div><div class="panel-heading ledger-heading"><h2>Player accounts</h2><input type="search" aria-label="Search player accounts" placeholder="Search name or ID" data-ledger-search value="'+esc(query)+'"></div><div class="panel-content" data-ledger-players>'+players()+'</div></section>';
 }
 function paint(sel,fn){const n=mounted()?.querySelector(sel);if(n)n.innerHTML=fn();}
 function updateTotals(){
  paint("[data-ledger-totals]",totals);
  const g=mounted()?.querySelector("[data-ledger-general]");if(g)g.textContent=money(allocation().general);
  const b=mounted()?.querySelector("[data-ledger-refresh]");if(b)b.disabled=busy;
 }
 function redraw(){updateTotals();paint("[data-ledger-accounts]",accountRows);paint("[data-ledger-players]",players);}
 async function refresh(){
  const s=current();if(!s||busy||!mounted())return;
  const token=seq;busy=true;next=Date.now()+10000;status="Reading Torn faction balances…";updateTotals();
  try{
   const data=await tornGuideApi.warSettlementRead({kind:"ledgerBalance",faction:s.faction});
   if(token!==seq||!current()||token!==seq)return;
   snapshot=M.balances(data,current().rows);checked=Date.now();requested=false;status="";
  }catch(e){if(token===seq){status=String(e.message??e);requested=!!e.warWait;if(!e.warWait){snapshot=null;checked=null;}}}
  finally{if(token===seq){busy=false;updateTotals();paint("[data-ledger-players]",players);}}
 }
 function wire(view){
  if(view.dataset.ledgerWired)return;view.dataset.ledgerWired="1";
  view.addEventListener("click",e=>{
   if(!mounted()||!current())return;const b=e.target.closest("[data-ledger-refresh],[data-ledger-add],[data-ledger-remove]");if(!b)return;
   if(b.hasAttribute("data-ledger-refresh")){requested=true;next=0;void refresh();}
   else if(b.hasAttribute("data-ledger-add")){
    try{const name=M.newAccountName(newName,accounts);accounts.push({name,value:"0"});newName="";accountError="";const input=mounted()?.querySelector("[data-ledger-new-name]");if(input)input.value="";redraw();}
    catch(e){accountError=String(e.message??e);}
    const error=mounted()?.querySelector("[data-ledger-account-error]");if(error)error.textContent=accountError;
   }
   else if(b.hasAttribute("data-ledger-remove")){const i=Number(b.dataset.ledgerRemove);if(accounts[i]&&M.parseMoney(accounts[i].value)===0){accounts.splice(i,1);redraw();}}
  });
  view.addEventListener("input",e=>{
   if(!mounted()||!current())return;const t=e.target;
   if(t.hasAttribute("data-ledger-search")){query=t.value;paint("[data-ledger-players]",players);return;}
   if(t.hasAttribute("data-ledger-new-name")){newName=t.value;return;}
   if(t.hasAttribute("data-ledger-amount")&&accounts[Number(t.dataset.ledgerAmount)]){const n=M.parseMoney(t.value);if(n!==null&&t.value!==fmt(n)){t.value=fmt(n);}const i=Number(t.dataset.ledgerAmount);accounts[i].value=t.value;const remove=mounted()?.querySelector('[data-ledger-remove="'+i+'"]');if(remove)remove.disabled=n!==0;}
   else return;updateTotals();
  });
 }
 function tick(){
  const was=scope,s=current();if(was!==scope&&mounted()){const v=mounted();v.innerHTML='<div class="panel-content">Faction access changed. Reopen Ledger.</div>';return;}
  if(!s||!mounted()||document.visibilityState!=="visible"||busy||!requested||Date.now()<next)return;
  void refresh();
 }
 return {render,wire,tick};
})();
