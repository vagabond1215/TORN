"use strict";
// Local earmark drafts only: existing Faction Ledger remains canonical. Never book financial transactions here.
const tornFactionLedger=(()=>{
 const M=tornFactionLedgerModel,esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const fmt=x=>x===null||x===undefined?"—":Number(x).toLocaleString("en-US"),money=x=>x===null||x===undefined?"—":(x<0?"−$":"$")+fmt(Math.abs(x));
 let scope=null,seq=0,snapshot=null,checked=null,busy=false,next=0,requested=true,status="",query="",playerSort="name",playerDirection="asc",newName="",accountError="",accounts=[],mode="ledger",historyStatus="",historyNext=0,historySources=new Map(),historyLocal=new Map(),historyLocalAt=new Map(),historyRequest=null,historySeq=0,historyBusy=false,historyLoaded=false,historyRestoring=false,historyChecked=new Map(),historyCoverage={},balanceLoaded=false,balanceRestoring=false,balanceRecord=null,balanceRoster=null,cacheStatus="",balanceDenied=false,reviewTarget=null,reviewNotice="",unmarkedPage=0,auditPage=0,reviewRevision=null,reconciliationPage=0,linkedPage=0,reportDates=null,reportGranularity="day",backupPending=null,backupBusy=false;
 const defaults=()=>[];
 function current(){
  const a=tornGuideApi.factionAccess(),s=a.snapshot,valid=s&&!a.stale&&s.owner===tornGuideApi.state.identity?.id&&Array.isArray(s.rows);
  const k=valid?JSON.stringify([s.owner,s.faction,s.connection]):null;
  if(scope!==k){scope=k;seq++;snapshot=null;checked=null;busy=false;next=0;requested=true;status="";query="";playerSort="name";playerDirection="asc";newName="";accountError="";accounts=defaults();historyStatus="";historyNext=0;historySources=new Map();historyLocal=new Map();historyLocalAt=new Map();historyRequest=null;historyBusy=false;historyLoaded=false;historyRestoring=false;historyChecked=new Map();historyCoverage={};balanceLoaded=false;balanceRestoring=false;balanceRecord=null;balanceRoster=null;cacheStatus="";balanceDenied=false;reviewTarget=null;reviewNotice="";unmarkedPage=0;auditPage=0;reviewRevision=null;reconciliationPage=0;linkedPage=0;reportDates=null;reportGranularity="day";backupPending=null;backupBusy=false;}
  if(valid&&balanceRecord&&balanceRoster!==s.rows){const restored=M.restoreBalance(balanceRecord,s,s.rows);snapshot=restored?.snapshot??null;checked=restored?.at??null;balanceRoster=s.rows;}
  return valid?s:null;
 }
 const mounted=()=>location.hash==="#faction-management"?document.querySelector("[data-ledger-workspace]"):null;
 const table=(heads,rows)=>'<div class="faction-table-scroll"><table class="faction-table ledger-table"><thead><tr>'+heads.map(x=>'<th>'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
 function localWarRows(){
  const s=current();if(!s)throw Error("Verified faction access required.");
  accounts=M.readAllocation(localStorage,s).rows;
  return new Map(accounts.map(x=>[x.name.toLowerCase(),x.amount]));
 }
 function allocation(){
  let war=new Map(),warKnown=false;
  try{war=localWarRows();warKnown=true;return {...M.earmarks(snapshot?.liquid??null,accounts),war,warKnown,error:""};}
  catch(e){return {reserved:null,general:null,war,warKnown,error:e.message};}
 }
 function warAllocationStatus(q){
  const s=current();if(!s)return "unavailable";
  try{return M.warReceiptState(M.readWarEarmarks(localStorage,s),q);}catch{return "unavailable";}
 }
 async function applyWarAllocation(s,q,guard){
  const same=()=>{const live=current();return !!live&&live.owner===s.owner&&live.faction===s.faction&&live.connection===s.connection&&guard();};
  if(!same()||typeof navigator==="undefined"||!navigator.locks?.request)throw Error("Verified account and browser Web Locks required to apply local allocations.");
  return navigator.locks.request("torn-guide:war-earmarks:"+JSON.stringify([s.owner,s.faction]),{mode:"exclusive",ifAvailable:true},lock=>{
   if(!lock||!same())throw Error("Allocation review changed or another tab is applying it; retry.");
   localWarRows();
   const result=M.saveWarEarmark(localStorage,s,q,[],snapshot?.liquid??null);
   localWarRows();return result;
  });
 }
 function observationStatus(){const observed=checked?"Last verified balance · "+new Date(checked).toISOString().slice(0,19).replace("T"," ")+" TCT":"Awaiting verified balances";return [observed,mode!=="ledger"&&status==="Waiting for shared API budget."?"":status,cacheStatus,snapshot?.missing?snapshot.missing+" current roster balances missing from latest response; retained individual values marked; available funds unknown.":"",checked&&Date.now()-checked>=300000?"Saved observation; refresh for current amounts.":""].filter(Boolean).join(" · ");}
 const stat=(label,value)=>'<div><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>';
 function totals(){
  const a=allocation(),s=snapshot;
  return '<div class="war-values">'+stat("Total vault",money(s?.vault))+stat("Player balances (net)",money(s?.netMembers))+stat("Faction funds (net)",money(s?.factionMoney))+stat("Available faction cash",money(s?.liquid))+'</div><p class="ledger-status" role="status">'+esc(observationStatus())+'</p><p class="ledger-status" data-ledger-allocation-status>'+esc(a.error||"Earmarked: "+money(a.reserved)+" · General: "+money(a.general))+'</p>';
 }
 function accountRows(){
  const a=allocation();
  if(!a.warKnown)return '<p class="ledger-status">Local account journal unavailable; balances —; no changes allowed.</p>';
  return table(["Account","Opening","War allocations","Net transfers","Reviewed spending","Available",""],[...accounts.map(x=>{
   return ['<strong>'+esc(x.name)+'</strong>',money(x.opening)+(x.opened?'':' <button type="button" data-ledger-opening="'+esc(x.name)+'">Set opening</button>'),money(x.war),money(x.netTransfers),money(x.spent),'<strong>'+money(x.amount)+'</strong>','<button type="button" data-ledger-remove="'+esc(x.name)+'" aria-label="Remove account" '+(!x.opened&&!x.warHistory&&!x.transferHistory&&!x.expenseHistory?"":"disabled")+' title="Only accounts without financial history can be removed">×</button>'];
  }),["General (unallocated)","","","","",'<strong data-ledger-general>'+money(a.general)+'</strong>',""]])+transferMarkup(a);
 }
 function transferMarkup(a){
  const opts=["General",...accounts.map(x=>x.name)].map(n=>'<option>'+esc(n)+'</option>').join("");
  return '<div class="war-inline" data-ledger-transfer-form><label>From <select data-transfer-from>'+opts+'</select></label><label>To <select data-transfer-to>'+opts+'</select></label><label>Amount <input data-transfer-amount inputmode="numeric" placeholder="Whole dollars"></label><label>Reason <input data-transfer-note maxlength="500"></label><button type="button" data-ledger-transfer '+(a.error||a.general===null?"disabled":"")+'>Transfer earmark</button></div><p class="ledger-status">Internal transfers change only local account allocations; no money moves in Torn.</p>';
 }
 async function transferAccount(){
  const s=current(),v=mounted(),token=seq;if(!s||!v||mode!=="ledger")return;
  try{
   const fresh=()=>Number.isSafeInteger(snapshot?.liquid)&&Number.isSafeInteger(checked)&&Date.now()-checked<300000;
   if(!fresh())throw Error("Refresh complete faction balances before transferring.");
   const read=attr=>v.querySelector(attr)?.value??"",from=read("[data-transfer-from]"),to=read("[data-transfer-to]"),n=M.parseMoney(read("[data-transfer-amount]")),note=read("[data-transfer-note]").trim();
   if(!n||from===to||!note)throw Error("Select different accounts, a positive amount and a reason.");
   const before=M.readAllocation(localStorage,s,snapshot.liquid),balance=name=>name==="General"?before.general:before.rows.find(x=>x.name===name)?.amount;
   if(balance(from)==null||balance(to)==null||balance(from)<n)throw Error("Transfer exceeds source balance or account is missing.");
   if(!window.confirm("Reallocate "+money(n)+" from "+from+" to "+to+"? No Torn funds will move."))return;
   if(typeof navigator==="undefined"||!navigator.locks?.request||typeof crypto==="undefined"||!crypto.randomUUID)throw Error("Browser Web Locks and secure random ID required.");
   const q={id:crypto.randomUUID(),from,to,amount:n,note,at:Date.now()};
   await navigator.locks.request("torn-guide:war-earmarks:"+JSON.stringify([s.owner,s.faction]),{mode:"exclusive",ifAvailable:true},lock=>{
    const live=current();if(!lock||!live||seq!==token||mounted()!==v||mode!=="ledger"||!fresh()||JSON.stringify(M.readAllocation(localStorage,s,snapshot.liquid))!==JSON.stringify(before))throw Error("Balance or account changed; review again.");
    M.saveTransfer(localStorage,s,q,snapshot.liquid);
   });
   if(seq===token&&mounted()===v){accountError="Internal transfer saved locally.";redraw();}
  }catch(e){if(seq===token)accountError=String(e.message??e);}
  const error=mounted()?.querySelector("[data-ledger-account-error]");if(error)error.textContent=accountError;
 }
 function accountAuditMarkup(){
  try{
   const s=current();if(!s)return "";
   const corrections=M.correctionAudit(localStorage,s),reversed=new Set(corrections.filter(x=>x.kind==="reverse-transfer").map(x=>x.target));
   const originalReviews=M.reviewRevisions(localStorage,s),moves=M.transferAudit(localStorage,s),observed=transactionRows(),links=M.linkedWithdrawalAudit(localStorage,s);
   const rows=[
    ...M.accountAudit(localStorage,s),
    ...moves.map(x=>({...x,kind:reversed.has(x.id)?"transfer (reversed)":"transfer",name:x.from+" → "+x.to,control:reversed.has(x.id)?"":'<button type="button" data-ledger-reverse="'+esc(x.id)+'">Reverse</button>'})),
    ...originalReviews.map(({original:x,revision})=>{
     const candidates=observed.filter(row=>sameReview(row,x)&&row.at===x.at&&row.text===x.text),key=candidates.length===1?H().reviewKey(candidates[0]):null;
     return {at:x.reviewedAt,kind:revision?"original review (corrected)":"review",name:x.category+" · "+x.account,amount:x.amount,note:x.note,control:key?'<button type="button" data-ledger-review="'+esc(key)+'">Correct classification</button>':"Observation not retained"};
    }),
    ...links.map(({link,unlinked})=>({at:link.at,kind:unlinked?"linked withdrawal (corrected)":"linked withdrawal",name:link.member+" · Player account",amount:link.amount,note:link.note})),
    ...corrections.filter(x=>x.kind==="unlink-withdrawal").map(x=>({...x,kind:"withdrawal link correction",name:links.find(y=>y.link.id===x.target)?.link.member??x.target,amount:links.find(y=>y.link.id===x.target)?.link.amount})),
    ...corrections.filter(x=>x.kind!=="unlink-withdrawal").map(x=>({...x,kind:x.kind==="review"?"review correction":"transfer reversal",name:x.kind==="review"?x.replacement.category+" · "+x.replacement.account:"Reversal of "+x.target,amount:x.kind==="review"?x.replacement.amount:moves.find(t=>t.id===x.target)?.amount}))
   ].sort((a,b)=>b.at-a.at);
   const size=50,pages=Math.max(1,Math.ceil(rows.length/size));auditPage=Math.min(Math.max(0,auditPage),pages-1);
   return '<details '+(auditPage?"open":"")+'><summary>Local account history ('+rows.length+')</summary><div class="war-inline"><button type="button" data-ledger-audit-page="-1" '+(auditPage===0?"disabled":"")+'>Previous</button><span>Page '+(auditPage+1)+' / '+pages+'</span><button type="button" data-ledger-audit-page="1" '+(auditPage+1>=pages?"disabled":"")+'>Next</button></div>'+table(["Time (TCT)","Action","Account","Amount","Reason",""],rows.slice(auditPage*size,(auditPage+1)*size).map(x=>[esc(new Date(x.at).toISOString().slice(0,19).replace("T"," ")),esc(x.kind),esc(x.name),money(x.amount),esc(x.note),x.control??""]))+'</details>';
  }catch{return '<p>Local account history unavailable.</p>';}
 }
 async function reverseTransfer(id){
  const s=current(),v=mounted(),token=seq;if(!s||!v||mode!=="ledger")return;
  try{
   const fresh=()=>Number.isSafeInteger(snapshot?.liquid)&&Number.isSafeInteger(checked)&&Date.now()-checked<300000;
   if(!fresh())throw Error("Refresh complete faction balances before reversing.");
   const t=M.transferAudit(localStorage,s).find(x=>x.id===id);if(!t)throw Error("Transfer unavailable.");
   const before=M.readAllocation(localStorage,s,snapshot.liquid),note=window.prompt("Reason for reversing "+t.from+" → "+t.to+" ("+money(t.amount)+"):","");
   if(note===null)return;if(!note.trim())throw Error("Enter a reversal reason.");
   if(!window.confirm("Reverse this local transfer by reallocating "+money(t.amount)+" from "+t.to+" to "+t.from+"? No Torn money moves."))return;
   if(typeof navigator==="undefined"||!navigator.locks?.request||typeof crypto==="undefined"||!crypto.randomUUID)throw Error("Browser Web Locks and secure random ID required.");
   const q={id:crypto.randomUUID(),kind:"reverse-transfer",target:id,note,at:Date.now()};
   await navigator.locks.request("torn-guide:war-earmarks:"+JSON.stringify([s.owner,s.faction]),{mode:"exclusive",ifAvailable:true},lock=>{
    const live=current();if(!lock||!live||seq!==token||mounted()!==v||mode!=="ledger"||!fresh()||JSON.stringify(M.readAllocation(localStorage,s,snapshot.liquid))!==JSON.stringify(before))throw Error("Balance or account changed; review again.");
    M.saveCorrection(localStorage,s,q,snapshot.liquid);
   });
   if(seq===token&&mounted()===v){accountError="Transfer reversal saved; original retained.";redraw();}
  }catch(e){if(seq===token)accountError=String(e.message??e);}
  const error=mounted()?.querySelector("[data-ledger-account-error]");if(error)error.textContent=accountError;
 }
 async function changeAccount(kind,name){
  const s=current(),v=mounted(),token=seq;if(!s||!v||mode!=="ledger")return;
  try{
   localWarRows();let n=0,note="";
   if(kind==="create")name=M.newAccountName(name,accounts);
   if(kind==="opening"){
    if(snapshot?.liquid==null||!checked||Date.now()-checked>=300000)throw Error("Refresh complete faction balances before setting an opening earmark.");
    const raw=window.prompt("Additional opening earmark for "+name+" (exclude already applied war allocations):","0");if(raw===null)return;
    n=M.parseMoney(raw);if(n===null||n<=0)throw Error("Enter a positive whole-dollar amount.");
    const reason=window.prompt("Reason for this opening earmark (required):","");if(reason===null)return;note=reason.trim();if(!note)throw Error("Enter a reason.");
    if(!window.confirm("Reserve "+money(n)+" from existing General funds for "+name+"? No money transferred. Corrections will require a separate entry."))return;
   }
   if(kind==="remove"&&!window.confirm("Remove empty account "+name+"? Its name will be retired."))return;
   if(typeof navigator==="undefined"||!navigator.locks?.request)throw Error("Browser Web Locks required.");
   await navigator.locks.request("torn-guide:war-earmarks:"+JSON.stringify([s.owner,s.faction]),{mode:"exclusive",ifAvailable:true},lock=>{
    const live=current();if(!lock||!live||seq!==token||mounted()!==v||mode!=="ledger")throw Error("Account or view changed; retry.");
    if(kind==="opening"&&(snapshot?.liquid==null||!checked||Date.now()-checked>=300000))throw Error("Refresh complete faction balances first.");
    M.saveAccountEvent(localStorage,s,{kind,name,amount:n,at:Date.now(),note},snapshot?.liquid??null);
   });
   if(seq!==token||mounted()!==v)return;
   accountError="Account journal saved locally.";if(kind==="create"){newName="";const input=v.querySelector("[data-ledger-new-name]");if(input)input.value="";}redraw();
  }catch(err){if(seq===token)accountError=String(err.message??err);}
  const error=mounted()?.querySelector("[data-ledger-account-error]");if(error)error.textContent=accountError;
 }
 function players(){
  const q=query.trim().toLowerCase(),rows=M.sortPlayers((snapshot?.members??[]).filter(x=>!q||x.name?.toLowerCase().includes(q)||String(x.id).includes(q)),playerSort,playerDirection);
  if(!snapshot)return '<p class="ledger-status">No verified player balances yet.</p>';
  if(!rows.length)return '<p class="ledger-status">No matching player accounts.</p>';
  const roster=new Map((current()?.rows??[]).map(x=>[x.id,x])),now=Date.now(),middle=Math.ceil(rows.length/2);
  const sortButton=(field,label)=>'<button type="button" class="ledger-player-sort" data-ledger-sort="'+field+'" title="Sort '+esc(label)+(playerSort===field&&playerDirection==="asc"?" descending":" ascending")+'">'+esc(label)+(playerSort===field?'<span aria-hidden="true">'+(playerDirection==="asc"?" ▲":" ▼")+'</span>':"")+'</button>';
  const aria=fields=>fields.includes(playerSort)?' aria-sort="'+(playerDirection==="asc"?"ascending":"descending")+'"':"";
  const group=(list,label)=>'<table class="faction-table ledger-player-table" aria-label="'+label+'"><thead><tr><th scope="col"'+aria(["name","id"])+'>'+sortButton("name","Player")+' '+sortButton("id","[ID]")+'</th><th scope="col"'+aria(["money"])+'>'+sortButton("money","Balance")+'</th><th scope="col"'+aria(["points"])+'>'+sortButton("points","Points")+'</th></tr></thead><tbody>'+list.map(x=>{
   const member=roster.get(x.id),inactive=x.current&&member&&tornFactionRoster.classify(member,now).flag==="inactive",former=!x.current;
   const detail=[String(x.name??x.id)+" ["+x.id+"]",former?"Former member":inactive?"Inactive (7+ days since last action)":"Current member",x.retained?"Retained earlier observation":"",x.observedAt?"Observed "+new Date(x.observedAt).toISOString().slice(0,19).replace("T"," ")+" TCT":"No observed balance"].filter(Boolean).join(" · ");
   return '<tr><td><span class="ledger-player-name'+(former||inactive?' ledger-player-red':'')+'" title="'+esc(detail)+'">'+esc(x.name??x.id)+' <small>['+x.id+']</small>'+(x.retained?'<sup aria-label="Retained earlier balance" title="Retained earlier balance">*</sup>':'')+'</span></td><td'+(x.money<0?' class="ledger-player-negative"':'')+' title="'+esc(detail)+'">'+esc(money(x.money))+'</td><td'+(x.points<0?' class="ledger-player-negative"':'')+'>'+esc(fmt(x.points))+'</td></tr>';
  }).join("")+'</tbody></table>';
  return '<div class="ledger-player-columns">'+group(rows.slice(0,middle),"Player accounts, first group")+(rows.length>middle?group(rows.slice(middle),"Player accounts, second group"):"")+'</div>'+(rows.some(x=>x.retained)?'<p class="ledger-status">* Retained earlier balance; hover for observation time.</p>':"");
 }
 function playerAge(at,now=Date.now()){
  if(!at)return "Not yet updated";
  const seconds=Math.max(0,Math.floor((now-at)/1000));
  const [n,unit]=seconds<60?[seconds,"second"]:seconds<3600?[Math.floor(seconds/60),"minute"]:seconds<86400?[Math.floor(seconds/3600),"hour"]:[Math.floor(seconds/86400),"day"];
  return "Updated "+n+" "+unit+(n===1?"":"s")+" ago";
 }
 const refreshIcon='<svg class="refresh-symbol" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4.6L3 9m0-6v6h6"/><path d="M4 13a8 8 0 0 0 14.6 4.6L21 15m0 6v-6h-6"/></svg>';
 function playerHistory(rows,signed){
  if(!rows.length)return '<p class="ledger-status">No observed player transactions match.</p>';
  const cell=(label,value,extra="",tip="")=>'<div class="ledger-history-cell '+extra+'"><strong aria-label="'+esc(label)+': '+esc(value)+'" title="'+esc(tip||value)+'">'+esc(value)+'</strong></div>';
  const labels='<div class="ledger-history-labels"><div class="ledger-history-time-label">Time (TCT)</div><div class="ledger-history-summary ledger-history-column-labels"><span class="ledger-history-movement">Player / type</span><span>Amount</span><span>Total</span></div></div>';
  return '<div class="ledger-history-list">'+labels+'<div role="list" aria-label="Player transactions">'+rows.slice(0,200).map(x=>{
   const iso=new Date(x.at).toISOString(),day=iso.slice(0,10),time=iso.slice(11,19);
   const movement=(x.member?x.member+" · ":"")+x.kind;
   const hasChange=Number.isSafeInteger(x.memberDelta),hasCash=Number.isSafeInteger(x.cashDelta);
   const amount=hasChange?signed(x.memberDelta):hasCash?signed(x.cashDelta):money(x.amount);
   const amountTip=x.reason&&hasChange?"Source-reported member change; financial classification unresolved.":hasChange?(["reviewed withdrawal","reviewed deposit","linked withdrawal"].includes(x.memberDeltaSource)?"Player balance effect attributed by local review; not independently reported.":x.memberDeltaSource?"Deposit amount; balance change derived from deposit rule.":"Confirmed member balance change."):hasCash?"Cash movement only; member balance effect not verified.": "Transaction direction not verified.";
   return '<article class="ledger-history-item" role="listitem"><time class="ledger-history-time" datetime="'+esc(iso)+'"><strong>'+esc(day)+'</strong><span>'+esc(time)+' TCT</span></time>'+
    '<div class="ledger-history-main"><div class="ledger-history-summary">'+cell("Player / type",movement,"ledger-history-movement")+cell("Amount",amount,"",amountTip)+cell("Total",x.displayAfterSource?money(x.displayAfter)+"*":money(x.after),"",x.displayAfterSource?"Derived from latest balance observed "+new Date(x.displayAfterAt).toISOString().slice(0,19).replace("T"," ")+" TCT; funds history checked through observation, no later known change.":x.after==null?"Ending balance not included in this record":"Confirmed balance after transaction")+'</div>'+
    '<div class="ledger-history-detail">'+esc(x.text)+(x.reason?' · '+esc(x.reason):'')+'</div></div></article>';
  }).join("")+'</div></div>';
 }
 function transactionRows(){
  const funds=tornFactionLog.rowsFor("funds",historySources,"",historyLocal.get("funds")??[]),crimes=tornFactionLog.rowsFor("crimes",historySources,"",historyLocal.get("crimes")??[]).filter(x=>/successfully completed.*deposited into the faction vault/i.test(x.text));
  return [...funds,...crimes].sort((a,b)=>b.at-a.at).map(tornFactionMoneyHistory.transaction);
 }
 const H=()=>tornFactionMoneyHistory;
 function reviewRows(){const s=current();return s?M.readReviews(localStorage,s):[];}
 function revisionFor(row){const s=current();return s?M.reviewRevisions(localStorage,s).find(x=>sameReview(row,x.original)&&x.original.at===row.at&&x.original.text===row.text)??null:null;}
 function uniqueReviewRow(key){const rows=transactionRows().filter(x=>H().reviewKey(x)===key);return rows.length===1?rows[0]:null;}
 function sameReview(row,review){const key=H().reviewKey(row);return !!key&&(review.key===key||JSON.parse(review.key)[1]===JSON.parse(key)[1]&&review.at===row.at&&review.text===row.text);}
 function reviewMarkup(row,reviews){
  if(row.linkedRole)return esc(row.linkedRole==="conflict"?"Linked evidence conflict; unlink to resolve":row.linkedRole==="incomplete"?"Confirmed link; other evidence unavailable":row.linkedRole==="cash"?"Linked cash evidence; not counted twice":"Confirmed player withdrawal · Player account");
  const key=H().reviewKey(row),old=reviews.find(x=>sameReview(row,x));if(old){return old.at===row.at&&old.text===row.text?esc(old.category+" · "+old.account+" · "+old.note)+(key&&uniqueReviewRow(key)?' <button type="button" data-ledger-review="'+esc(key)+'">Correct</button>':""):"Saved review conflicts with observation";}
  const options=H().reviewOptions(row);if(!key||!options.length||!uniqueReviewRow(key))return esc(row.category?row.category+(row.account?" · "+row.account:""):"Unclassified");
  return (row.category?esc(row.category+(row.account?" · "+row.account:""))+" ":"")+'<button type="button" data-ledger-review="'+esc(key)+'">Classify</button>';
 }
 function activeLinks(){const s=current();return s?M.linkedWithdrawals(localStorage,s):[];}
 function matchingFor(rows,reviews){
  const result=H().withdrawalCandidates(rows,snapshot?.members??[],historyCoverage,reviews),ids=new Set(activeLinks().flatMap(x=>[x.cash,x.debit].map(l=>JSON.parse(l.key)[1])));
  const used=row=>{const k=H().reviewKey(row);return k&&ids.has(JSON.parse(k)[1]);};
  return {...result,candidates:result.candidates.filter(x=>!used(x.cash)&&!used(x.debit)),unmatched:result.unmatched.filter(x=>!used(x.cash))};
 }
 async function changeLink(action,id){
  const s=current(),v=mounted(),token=seq;if(!s||!v||mode!=="ledger"||reviewTarget)return;
  try{
   if(!navigator.locks?.request||!crypto.randomUUID)throw Error("Browser Web Locks and secure random ID required.");
   let q;
   if(action==="confirm"){
    const [ck,dk]=JSON.parse(id),pair=matchingFor(transactionRows(),reviewRows()).candidates.find(x=>x.status==="candidate"&&H().reviewKey(x.cash)===ck&&H().reviewKey(x.debit)===dk);
    if(!pair)throw Error("Pair evidence changed; review again.");
    const member=snapshot?.members.find(x=>x.current===true&&String(x.name).trim().toLowerCase()===String(pair.cash.member).trim().toLowerCase());
    if(!member)throw Error("Current member identity unavailable.");
    const note=window.prompt("Reason for confirming these two observations as one player withdrawal:","");
    if(note===null)return;if(!note.trim())throw Error("Enter a confirmation reason.");
    if(!window.confirm(pair.cash.text+"\n"+pair.debit.text+"\nConfirm one "+money(pair.cash.amount)+" player withdrawal? Faction effect $0. No Torn funds move."))return;
    const leg=row=>({key:H().reviewKey(row),at:row.at,text:row.text});
    q={id:crypto.randomUUID(),memberId:member.id,at:Date.now(),note,cash:leg(pair.cash),debit:leg(pair.debit)};
   }else{
    const link=activeLinks().find(x=>x.id===id);if(!link)throw Error("Link is no longer active.");
    const note=window.prompt("Reason for unlinking this withdrawal (original observations and confirmation retained):","");
    if(note===null)return;if(!note.trim())throw Error("Enter a correction reason.");
    if(!window.confirm("Unlink the "+money(link.amount)+" withdrawal for "+link.member+"? This changes local attribution only."))return;
    q={id:crypto.randomUUID(),kind:"unlink-withdrawal",target:id,note,at:Date.now()};
   }
   await navigator.locks.request("torn-guide:war-earmarks:"+JSON.stringify([s.owner,s.faction]),{mode:"exclusive",ifAvailable:true},lock=>{
    const live=current();if(!lock||!live||seq!==token||mounted()!==v||mode!=="ledger"||reviewTarget)throw Error("Scope or view changed; retry.");
    if(action==="confirm")M.saveLinkedWithdrawal(localStorage,s,q,transactionRows(),snapshot?.members??[],historyCoverage);
    else M.saveCorrection(localStorage,s,q,null);
   });
   if(seq===token&&mounted()===v){reviewNotice=action==="confirm"?"Withdrawal confirmed locally; no money moved.":"Link corrected; original confirmation retained.";redraw();paintHistory();}
  }catch(e){if(seq===token){reviewNotice=String(e.message??e);const n=mounted()?.querySelector("[data-ledger-review-notice]");if(n)n.textContent=reviewNotice;}}
 }
 function pairNotice(row){
  if(row.kind!=="Money given / withdrawal")return "";
  try{
   const p=matchingFor(transactionRows(),reviewRows()).candidates.find(x=>H().reviewKey(x.cash)===H().reviewKey(row)&&x.cash.at===row.at&&x.cash.text===row.text);
   if(!p)return "";
   return '<p role="status" class="ledger-status"><strong>Possible paired withdrawal:</strong> '+(p.debit?esc(p.debit.text):"Multiple possible balance decreases.")+' '+esc(p.reasons.join(" · "))+' If these are two legs of one withdrawal, the combined faction effect is zero. Do not classify the cash leg as a separate expense or a second player debit. Confirm eligible pairs in Withdrawal reconciliation before classifying independently.</p>';
  }catch{return '<p class="ledger-status">Pairing evidence unavailable.</p>';}
 }
 function reviewPanel(){
  if(!reviewTarget)return "";
  const row=uniqueReviewRow(reviewTarget);if(!row)return '<p>Observation unavailable or ambiguous.</p>';
  localWarRows();const prior=reviewRevision?.current,names=["General","Player account",...accounts.map(x=>x.name).filter(x=>x!=="General"&&x!=="Player account")];
  const options=(values,selected)=>values.map(x=>'<option '+(x===selected?"selected":"")+'>'+esc(x)+'</option>').join("");
  return '<section class="panel-content" data-ledger-review-form><strong>'+(prior?"Correct saved classification":"Classify observed transaction")+'</strong>'+(prior?'<p>Current: '+esc(prior.category+" · "+prior.account+" · "+prior.note)+'. Original will be retained.</p>':"")+'<p>'+esc(row.text)+'</p>'+pairNotice(row)+'<label>Category <select data-review-category>'+options(H().reviewOptions(row),prior?.category)+'</select></label> <label>Funding account <select data-review-account>'+options(names,prior?.account)+'</select></label> <label>Reason / what for <input data-review-note maxlength="500"></label><p class="fine-print">Player deposits and withdrawals use Player account; donations and war payouts use General. Named-account withdrawals reduce combined available earmarks after a newer complete balance observation. For cash payments, confirm this is not a second entry for an already credited payout. Corrections change local attribution only.</p><label><input type="checkbox" data-review-confirm> I reviewed this observation and funding source.</label> <button type="button" data-ledger-review-save>Save '+(prior?"correction":"classification")+'</button> <button type="button" data-ledger-review-cancel>Cancel</button></section>';
 }
 async function saveReview(){
  const s=current(),v=mounted(),key=reviewTarget,row=uniqueReviewRow(key),token=seq;if(!s||!v||!row)return;
  const category=v.querySelector("[data-review-category]")?.value,account=v.querySelector("[data-review-account]")?.value,note=v.querySelector("[data-review-note]")?.value,approved=v.querySelector("[data-review-confirm]")?.checked;
  try{
   if(!approved||!note?.trim())throw Error("Review the transaction and enter a reason.");
   // A possible debit/cash pair must not be independently booked through the
   // ordinary classification path. Leave it visible until a linked review exists.
   const paired=()=>row.kind==="Money given / withdrawal"&&matchingFor(transactionRows(),reviewRows()).candidates.some(x=>H().reviewKey(x.cash)===key&&x.cash.at===row.at&&x.cash.text===row.text);
   if(paired()&&["Player withdrawal","Fund withdrawal"].includes(category))throw Error("Possible paired withdrawal; independent classification would risk double-counting. Leave for linked reconciliation.");
   const effect=H().reviewEffect(row,category),named=account!=="General"&&account!=="Player account",prior=reviewRevision;
   if(prior&&(!Number.isSafeInteger(checked)||Date.now()-checked>=300000||snapshot?.liquid==null))throw Error("Refresh complete balances before correcting.");
   if(["Player withdrawal","Player deposit"].includes(category)!==(account==="Player account")||["War payout","Donation"].includes(category)&&account!=="General")throw Error("Select the appropriate funding account.");
   if(named&&((localWarRows().get(account.toLowerCase())??0)+(prior?.current.account.toLowerCase()===account.toLowerCase()?prior.current.release:0)<row.amount||effect.factionDelta!==-row.amount||!Number.isSafeInteger(checked)||checked<row.at+1000||snapshot?.liquid==null))throw Error("Named funding requires a confirmed faction expense and a newer complete vault snapshot.");
   if(typeof navigator==="undefined"||!navigator.locks?.request)throw Error("Browser Web Locks required.");
   const q={key:prior?.original.key??key,text:row.text,at:row.at,category,note,account,amount:row.amount,reviewedAt:Date.now(),release:named?row.amount:0};
   const correction=prior?{id:crypto.randomUUID(),kind:"review",target:prior.original.key,previous:prior.revision,note,at:q.reviewedAt,replacement:q}:null;
   await navigator.locks.request("torn-guide:war-earmarks:"+JSON.stringify([s.owner,s.faction]),{mode:"exclusive",ifAvailable:true},lock=>{
    const live=current(),fresh=uniqueReviewRow(key);if(!lock||!live||seq!==token||reviewTarget!==key||!mounted()||fresh?.text!==row.text||fresh?.at!==row.at)throw Error("Observation or account changed; retry.");
    if(named&&(!Number.isSafeInteger(checked)||checked<row.at+1000||snapshot?.liquid==null))throw Error("Balance observation changed; retry.");
    if(paired()&&["Player withdrawal","Fund withdrawal"].includes(category))throw Error("New pairing evidence; leave for linked reconciliation.");
    if(JSON.stringify(revisionFor(fresh))!==JSON.stringify(prior))throw Error("Classification changed; reopen review.");
    if(correction){if(Date.now()-checked>=300000||snapshot?.liquid==null)throw Error("Refresh complete balances first.");M.saveCorrection(localStorage,s,correction,snapshot.liquid);}
    else M.saveReview(localStorage,s,q,[],snapshot?.liquid??null);
   });
   if(seq===token){reviewTarget=null;reviewRevision=null;reviewNotice="Classification saved locally; no money moved.";redraw();paintHistory();}
  }catch(e){if(seq===token){reviewNotice=String(e.message??e);const n=mounted()?.querySelector("[data-ledger-review-notice]");if(n)n.textContent=reviewNotice;}}
 }
 function unmarkedMarkup(all,reviews,error,linked=new Map()){
  const rows=H().unmarked(all,reviews).filter(x=>!linked.has(x)||linked.get(x).linkedRole==="conflict"),size=50,pages=Math.max(1,Math.ceil(rows.length/size));
  unmarkedPage=Math.min(Math.max(0,unmarkedPage),pages-1);
  return '<section class="ledger-unmarked"><div class="ledger-heading"><h3>Unmarked transactions ('+rows.length+')</h3><div class="war-inline"><button type="button" data-ledger-unmarked-page="-1" '+(unmarkedPage===0?"disabled":"")+'>Previous</button><span>Page '+(unmarkedPage+1)+' / '+pages+'</span><button type="button" data-ledger-unmarked-page="1" '+(unmarkedPage+1>=pages?"disabled":"")+'>Next</button></div></div><p class="ledger-status">All retained unmarked funds observations; OC income/payouts and explicit war payouts excluded. Ordinary deposits are included even with zero faction change. Unknown or ambiguous observations remain visible; history coverage is incomplete.</p>'+ (error?'<p>Reviews unavailable; count may include previously reviewed observations.</p>':"")+(rows.length?table(["Time (TCT)","Movement","Amount","Category / funding","Detail"],rows.slice(unmarkedPage*size,(unmarkedPage+1)*size).map(x=>[new Date(x.at).toISOString().slice(0,19).replace("T"," "),esc(x.kind),esc(money(x.amount)),error?"Review unavailable":reviewMarkup({...x,...linked.get(x)},reviews),esc(x.text)])):"<p>No unmarked transactions in retained observations.</p>")+'</section>';
 }
 function reconciliationMarkup(all,reviews,error){
  if(error)return '<p class="ledger-status">Reconciliation unavailable while local reviews cannot be read.</p>';
  const result=matchingFor(all,reviews),rows=result.candidates,size=25,pages=Math.max(1,Math.ceil(rows.length/size));
  reconciliationPage=Math.min(Math.max(0,reconciliationPage),pages-1);
  const ready=rows.filter(x=>x.status==="candidate").length;
  return '<section class="ledger-unmarked"><div class="ledger-heading"><h3>Withdrawal reconciliation ('+rows.length+' possible pairs)</h3><div class="war-inline"><button type="button" data-ledger-reconcile-page="-1" '+(reconciliationPage===0?"disabled":"")+'>Previous</button><span>Page '+(reconciliationPage+1)+' / '+pages+'</span><button type="button" data-ledger-reconcile-page="1" '+(reconciliationPage+1>=pages?"disabled":"")+'>Next</button></div></div><p class="ledger-status">'+ready+' strong candidates · '+(rows.length-ready)+' require additional evidence · '+result.unmatched.length+' cash withdrawals without nearby matching decrease. Candidates use a 60-second window, exact amount and member; actor, stable identity, roster and coverage checked. No pair is confirmed or booked automatically. Matching credits are not assumed to be withdrawals.</p>'+(rows.length?table(["Cash observation","Possible balance decrease","Amount","If paired: faction effect","Evidence / status"],rows.slice(reconciliationPage*size,(reconciliationPage+1)*size).map(x=>[esc(x.cash.text),x.debit?esc(x.debit.text):"Multiple candidates",money(x.cash.amount),x.effect?money(x.effect.factionDelta):"—",(x.status==="candidate"?'<button type="button" data-ledger-link-confirm="'+esc(JSON.stringify([H().reviewKey(x.cash),H().reviewKey(x.debit)]))+'">Confirm pair</button>':esc(x.reasons.join(" · ")))])):"<p>No possible debit/cash pairs in retained observations.</p>")+'</section>';
 }
 function confirmedMarkup(all,error,linked){
  if(error)return "";
  const scope=current();if(!scope)return "";
  const audit=M.linkedWithdrawalAudit(localStorage,scope);
  if(!audit.length)return "";
  const status=id=>{const rows=[...linked.values()].filter(x=>x.linkedId===id);return rows.length===2&&rows.some(x=>x.linkedRole==="debit")&&rows.some(x=>x.linkedRole==="cash")?"Both observations retained":rows.some(x=>x.linkedRole==="conflict")?"Linked evidence conflict; classified effects withheld":"Other evidence unavailable; effects withheld";};
  const records=audit.slice().reverse(),size=25,pages=Math.max(1,Math.ceil(records.length/size));
  linkedPage=Math.max(0,Math.min(linkedPage,pages-1));
  return '<section class="ledger-unmarked"><h3>Confirmed withdrawal history ('+audit.length+')</h3><p class="ledger-status">Local review only; original records retained. Complete uncontested pairs have zero faction effect; disputed pairs remain unresolved. No Torn funds move.</p><div class="war-inline"><button type="button" data-ledger-linked-page="-1" '+(linkedPage===0?"disabled":"")+'>Previous</button><span>Page '+(linkedPage+1)+' / '+pages+'</span><button type="button" data-ledger-linked-page="1" '+(linkedPage+1>=pages?"disabled":"")+'>Next</button></div>'+table(["Member","Original cash observation","Original balance decrease","Amount","Review / status"],records.slice(linkedPage*size,(linkedPage+1)*size).map(({link,unlinked})=>[esc(link.member+" ["+link.memberId+"]"),esc(new Date(link.cash.at).toISOString()+" · "+link.cash.text),esc(new Date(link.debit.at).toISOString()+" · "+link.debit.text),money(link.amount),esc(new Date(link.at).toISOString()+" · "+link.note)+"<p>"+esc(unlinked?"Unlinked: "+new Date(unlinked.at).toISOString()+" · "+unlinked.note:status(link.id))+"</p>"+(unlinked?"":'<button type="button" data-ledger-link-unlink="'+esc(link.id)+'">Unlink / correct</button>')]))+'</section>';
 }
 function backupPanel(){
  return '<details data-financial-backup><summary>Financial backup and recovery</summary><p class="ledger-status">Encrypted local financial backup for the verified owner and faction. Includes account journal, payout attribution, saved settlement inputs and balance-evidence baselines, plus retained API funds/crime history. Excludes API credentials, current vault snapshot, cached war reports, Companion-only history and session Give attempts. Keep your passphrase and file privately; no password recovery. Close other Guide tabs before recovery.</p><div class="war-inline"><label>Recovery passphrase <input type="password" autocomplete="new-password" data-financial-secret minlength="12" maxlength="1024"></label><label>Repeat for export <input type="password" autocomplete="new-password" data-financial-confirm maxlength="1024"></label><button type="button" data-financial-backup-action="export">Export encrypted backup</button></div><div class="war-inline"><label>Encrypted backup file <input type="file" accept=".json,application/json" data-financial-file></label><button type="button" data-financial-backup-action="preview">Validate and preview</button></div><p data-financial-backup-status role="status" class="ledger-status"></p><div data-financial-backup-preview></div></details>';
 }
 function financialPreview(p){
  const names={ledger:"Account journal",payouts:"Payout attribution",sale:"War settlement",aliases:"War aliases",baseline:"Payout balance evidence"};
  return '<h3>Recovery preview</h3><p>Player #'+p.archive.owner+' · Faction #'+p.archive.faction+' · '+esc(new Date(p.archive.createdAt).toISOString())+'</p><p class="ledger-status">No changes applied by preview. Existing differing or extra local records block local recovery. History recovery is a separate transaction; conflicts block all history additions. Recovered logs do not establish current API coverage.</p>'+table(["Local record","War","Decision"],p.local.rows.map(x=>[esc(names[x.type]),esc(x.id??"—"),esc(x.state)]))+'<button type="button" data-financial-backup-action="local" '+(p.local.blocked||!p.local.missing?"disabled":"")+'>Restore '+p.local.missing+' missing local records</button>'+ (p.local.blocked?'<p>Local recovery blocked; preserve both copies. No automatic merge or replacement.</p>':"")+'<h3>Retained financial history</h3>'+table(["Source","Existing","In file","New","Already present"],p.news.summary.map(x=>[esc(x.source),x.local,x.incoming,x.added,x.duplicates]))+'<button type="button" data-financial-backup-action="history" '+(p.news.blocked||!p.news.summary.some(x=>x.added)?"disabled":"")+'>Restore missing history</button>'+ (p.news.blocked?'<p>History conflict: stable IDs disagree. No history will be written.</p>':"")+' <button type="button" data-financial-backup-action="clear">Discard preview</button>';
 }
 async function financialBackup(action){
  const s=current(),v=mounted(),token=seq;if(!s||!v||mode!=="reports"||backupBusy)return;
  const B=tornFactionFinancialBackup,C=tornFactionDataCache,lockName="torn-guide:war-earmarks:"+JSON.stringify([s.owner,s.faction]);
  const guard=()=>{const live=current();return !!live&&seq===token&&mounted()===v&&mode==="reports";};
  const status=msg=>{if(guard()){const el=v.querySelector("[data-financial-backup-status]");if(el)el.textContent=msg;}};
  const paintPreview=()=>{if(guard()){const el=v.querySelector("[data-financial-backup-preview]");if(el)el.innerHTML=backupPending?financialPreview(backupPending):"";}};
  const secret=v.querySelector("[data-financial-secret]"),confirm=v.querySelector("[data-financial-confirm]"),file=v.querySelector("[data-financial-file]");
  const password=secret?.value??"",confirmation=confirm?.value??"",chosenFile=file?.files?.[0];
  if(secret)secret.value="";if(confirm)confirm.value="";
  if(action==="clear"){backupPending=null;paintPreview();status("Preview discarded.");return;}
  backupBusy=true;status("Checking financial records…");
  try{
   if(!navigator.locks?.request)throw Error("Browser Web Locks required for financial recovery.");
   const canonicalNews=async()=>{const raw=await C.financialNews(s),out={};for(const k of ["depositFunds","giveFunds","crime"])if(raw[k]!=null)out[k]=B.newsRecord(k,raw[k]);return out;};
   const capture=async a=>{const currentNews=await canonicalNews();if(!guard())throw Error("Faction scope changed.");return {archive:a,local:B.localPlan(localStorage,s,a),news:B.newsPlan(currentNews,a.news),expectedNews:JSON.stringify(currentNews)};};
   const locked=fn=>navigator.locks.request(lockName,{mode:"exclusive",ifAvailable:true},lock=>{if(!lock||!guard())throw Error("Faction scope changed or another tab is writing; retry.");return fn();});
   if(action==="export"){
    if(password!==confirmation)throw Error("Recovery passphrases do not match.");
    const a=await locked(async()=>{const local=B.localRecords(localStorage,s),news=await canonicalNews();if(!guard()||JSON.stringify(B.localRecords(localStorage,s))!==JSON.stringify(local))throw Error("Financial records changed during capture; retry.");return B.archive(s,local,news);});
    const text=await B.encrypt(s,a,password);if(!guard())throw Error("Faction scope changed.");
    const url=URL.createObjectURL(new Blob([text],{type:"application/json"})),aTag=document.createElement("a");aTag.href=url;aTag.download="torn-financial-"+s.owner+"-"+s.faction+"-"+new Date(a.createdAt).toISOString().slice(0,10)+".json";
    document.body.append(aTag);try{aTag.click();}finally{aTag.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    status("Encrypted financial backup prepared. Keep the file and independent passphrase safely.");
   }else if(action==="preview"){
    backupPending=null;paintPreview();
    if(!chosenFile||chosenFile.size>B.maxFile)throw Error("Choose an encrypted financial backup within the size limit.");
    const a=await B.decrypt(s,await chosenFile.text(),password);if(!guard())throw Error("Faction scope changed.");
    backupPending=await capture(a);paintPreview();status("Validated backup. Review both recovery sections before applying.");
   }else if(action==="local"||action==="history"){
    const p=backupPending;if(!p)throw Error("Validate a backup first.");
    if(action==="local"?(p.local.blocked||!p.local.missing):(p.news.blocked||!p.news.summary.some(x=>x.added)))throw Error("This recovery section is blocked or has nothing to add.");
    if(!window.confirm("Close all other Guide tabs before continuing. Restore only missing "+(action==="local"?"local financial records":"history observations")+" for this player and faction? No existing records will be overwritten. Keep the original backup."))return;
    const count=await locked(()=>action==="local"?B.restoreLocal(localStorage,s,p.archive,B.signature(p.local),guard):C.restoreFinancialNews(s,p.archive.news,p.expectedNews,guard,B));
    if(!guard())return;
    if(action==="history"){
     // In-flight collection may have read an old cache snapshot. Reload to rehydrate safely.
     backupPending=null;paintPreview();status("Restored "+count+" history observations. Reload the Guide before relying on reports; the imported rows have no restored coverage claim.");
     if(window.confirm("Reload the Guide to rehydrate restored history? Reconnect your API session if needed."))location.reload();
    }else{
     backupPending=await capture(p.archive);paintPreview();redraw();paintHistory();status("Restored "+count+" local records. Existing values were not overwritten. History recovery is separate.");
    }
   }
  }catch(e){status(String(e.message??e));}
  finally{if(guard()){backupBusy=false;if(file&&action==="preview")file.value="";}else if(seq===token){backupBusy=false;backupPending=null;}}
 }
 function reportControls(){
  const R=tornFactionFinancialReport;reportDates??=R.preset(30);
  return '<div class="war-inline"><label>Period <select data-report-preset><option value="custom">Custom dates</option>'+[1,7,30,90,365].map(n=>'<option value="'+n+'" '+(JSON.stringify(R.preset(n))===JSON.stringify(reportDates)?"selected":"")+'>'+n+' TCT day'+(n===1?"":"s")+'</option>').join("")+'</select></label><label>From (TCT) <input type="date" data-report-start value="'+esc(reportDates.start)+'"></label><label>Through (TCT) <input type="date" data-report-end value="'+esc(reportDates.end)+'"></label><label>Group <select data-report-group>'+[["day","Daily"],["week","Weekly"],["month","Monthly"]].map(([k,label])=>'<option value="'+k+'" '+(reportGranularity===k?"selected":"")+'>'+label+'</option>').join("")+'</select></label><button type="button" data-report-apply>Apply</button></div><p data-report-error class="ledger-status" role="status"></p><p class="ledger-status">Date filters use Torn City Time (UTC); today is partial. Current balances and earmarks are not historical period-end balances.</p>';
 }
 function reportAccounts(){
  const s=current();if(!s)return "";
  try{
   const a=M.readAllocation(localStorage,s);let available=null;try{available=M.readAllocation(localStorage,s,snapshot?.liquid??null);}catch{}
   return '<p class="ledger-status">Positive player balances (liabilities): '+money(snapshot?.missing?null:snapshot?.positiveMembers)+' · Latest balance observation: '+esc(checked?new Date(checked).toISOString():"Unknown")+'</p><h3>Current local account allocation</h3>'+table(["Account","Opening","War allocations","Net transfers","Reviewed spending","Available"],[...a.rows.map(x=>[esc(x.name),money(x.opening),money(x.war),money(x.netTransfers),money(x.spent),money(x.amount)]),["General (unallocated)","—","—","—","—",money(available?.general)]])+'<p class="ledger-status">Lifetime local account totals, not income or expense for the selected period. Transfers and allocations are internal subdivisions.</p>';
  }catch(e){return '<p class="ledger-status">'+esc("Account journal unavailable: "+String(e.message??e))+'</p>';}
 }
 function reportMarkup(){
  const s=current();if(!s)return "";
  try{
   const R=tornFactionFinancialReport,links=activeLinks(),reviews=reviewRows(),q=R.report({rows:transactionRows(),reviews,links,coverage:historyCoverage,...(reportDates??R.preset(30)),granularity:reportGranularity}),t=q.totals;
   const stamp=x=>x===null?"Unknown":new Date(x).toISOString().slice(0,19).replace("T"," ")+" TCT";
   const heads=["Observations","Vault in","Vault out","Faction income*","Faction expense*","Net*","Unresolved"];
   const summary=(label,field,rows)=>'<h3>'+esc(label)+'</h3>'+ (rows.length?table([field,...heads],rows.map(x=>[esc(x.name),esc(x.count),money(x.cashKnown?x.vaultIn:null),money(x.cashKnown?x.vaultOut:null),money(x.factionKnown?x.income:null),money(x.factionKnown?x.expense:null),money(x.factionKnown?x.net:null),esc(x.unresolved)])):'<p>No retained observations in this period.</p>');
   const ocIncome=q.categories.find(x=>x.name==="OC income"),ocPayout=q.categories.find(x=>x.name==="OC payout");
   const oc='<h3>Organized crime activity</h3><div class="war-values">'+stat("Retained OC income",money(ocIncome?.factionKnown?ocIncome.income:null))+stat("Retained OC distributions",money(ocPayout?.factionKnown?ocPayout.expense:null))+stat("Observed OC net subtotal",money(ocIncome?.factionKnown||ocPayout?.factionKnown?(ocIncome?.income??0)-(ocPayout?.expense??0):null))+'</div><p class="ledger-status">Income and distributions are grouped by their own observation dates, not matched to a particular crime. Unknown or absent activity is not proof of zero; net is a partial subtotal.</p>';
   const war=(()=>{try{
    const a=R.warAttributions(tornWarPayoutEvidence.reviews(localStorage,s),q.eligibleLinks,q.range);
    return '<h3>War payout attribution</h3><p class="ledger-status">Manually attributed credit and cash evidence by observation date, not additional financial postings or proof of all amounts owed. Cash withdrawn need not equal credited amounts within a period.</p>'+(a.wars.length?table(["War ID","Attributed credits","Credit amount","Attributed cash","Cash amount","Cash conflicts"],a.wars.map(w=>[esc(w.warId),esc(w.credits),money(w.credited),esc(w.withdrawals),money(w.cash),esc(w.conflicts)])):'<p>No active war payout attributions in this period.</p>')+'<p>Attribution corrections recorded during period: '+a.corrections+'</p>';
   }catch(e){return '<p class="ledger-status">'+esc("War attribution unavailable: "+String(e.message??e))+'</p>';}})();
   const audits=(()=>{try{const inside=x=>x.at>=q.range.from&&x.at<q.range.to;
    return '<h3>Local journal activity</h3><p>'+M.transferAudit(localStorage,s).filter(inside).length+' internal transfer records · '+M.correctionAudit(localStorage,s).filter(inside).length+' correction records · '+M.accountAudit(localStorage,s).filter(inside).length+' account events recorded during period. These are audit counts, not financial movements.</p>';
   }catch(e){return '<p class="ledger-status">'+esc(String(e.message??e))+'</p>';}})();
   return '<h3>Retained financial movements</h3><p class="ledger-status">'+esc(q.range.start+" to "+q.range.end+" TCT · "+t.count+" observations · "+t.unresolved+" unresolved · "+(q.coverageComplete?"All three API head windows cover this range; semantic completeness is not guaranteed.":"Incomplete API coverage; totals are partial and missing activity is unknown."))+'</p><div class="war-values">'+stat("Observed vault in",money(t.cashKnown?t.vaultIn:null))+stat("Observed vault out",money(t.cashKnown?t.vaultOut:null))+stat("Classified faction income*",money(t.factionKnown?t.income:null))+stat("Classified faction expense*",money(t.factionKnown?t.expense:null))+stat("Classified net*",money(t.factionKnown?t.net:null))+'</div><p class="ledger-status">* Only resolved observed or locally classified effects; not a statement of complete profit. Player deposits and confirmed linked withdrawals do not change faction-owned funds. Unresolved pairs are excluded from classified net but unique observed vault cash legs remain in vault totals. Observation counts include both original legs. A dash means no known effect in the retained observations; zero is a known subtotal, not evidence of complete history.</p><h3>Source coverage</h3>'+table(["Source","Head window after (exclusive)","Checked through","Selected range"],q.coverage.map(c=>[esc(c.source),esc(stamp(c.from)),esc(stamp(c.through)),c.covered?"Covered":"Incomplete"]))+summary("Movement by category","Category",q.categories)+summary("Movement by funding account","Account",q.accounts)+summary("Historical movement trends","Period",q.trends)+oc+war+'<p class="ledger-status">For individual war settlement profit, sale value and Xanax cost, use War Payout. Cross-war realized profitability and outstanding obligations are not inferred from partial transaction history.</p>'+audits+'<h3>Unresolved observations ('+q.unresolved.length+')</h3>'+(q.unresolved.length?table(["Time (TCT)","Reason","Original detail"],q.unresolved.slice(0,100).map(x=>[esc(stamp(x.at)),esc(x.reason),esc(x.text)])):'<p>No unresolved observations in the retained period.</p>')+(q.unresolved.length>100?'<p>Showing newest 100; use date filters or Ledger for additional records.</p>':"");
  }catch(e){return '<p class="ledger-status" role="status">'+esc("Financial report unavailable: "+String(e.message??e))+'</p>';}
 }
 function applyReportFilters(preset=null){
  const v=mounted();if(!v||mode!=="reports")return;
  const error=v.querySelector("[data-report-error]");
  try{
   const R=tornFactionFinancialReport,next=preset===null?{start:v.querySelector("[data-report-start]").value,end:v.querySelector("[data-report-end]").value}:R.preset(preset),group=v.querySelector("[data-report-group]").value;
   R.range(next.start,next.end);if(!["day","week","month"].includes(group))throw Error("Choose a grouping.");
   reportDates=next;reportGranularity=group;
   v.querySelector("[data-report-start]").value=next.start;v.querySelector("[data-report-end]").value=next.end;
   v.querySelector("[data-report-preset]").value=String([1,7,30,90,365].find(n=>JSON.stringify(R.preset(n))===JSON.stringify(next))??"custom");
   if(error)error.textContent="";paint("[data-ledger-history]",transactions);
  }catch(e){if(error)error.textContent=String(e.message??e);}
 }
 function transactions(){
  if(mode==="reports")return reportMarkup();
  const all=transactionRows();let reviews=[],reviewError="",projection;try{reviews=reviewRows();projection=H().financialEffects(all,reviews,activeLinks());}catch(e){reviewError=String(e.message??e);}
  const linked=projection?.linked??new Map();
  const annotated=all.map(x=>{
   const effect=projection?.effects.get(x);
   if(!effect)return {...x,factionDelta:null,reason:"Financial classification unavailable"};
   // Player history displays explicit source observations even if classification is unresolved.
   // Never use raw parser faction effects as recognized income or expense.
   const row={...x,...effect,id:x.id};
   if(mode==="player-accounts"&&effect.reason){row.memberDelta=x.memberDelta;row.cashDelta=x.cashDelta;row.memberDeltaSource=x.memberDeltaSource;}
   return row;
  });
  const q=query.trim().toLowerCase();
  const observed=mode==="ledger"?annotated:tornFactionMoneyHistory.latestTotals(annotated,snapshot?.members??[],historyCoverage);
  const rows=observed.filter(x=>mode==="ledger"?(x.factionDelta!==0||x.category==="Player withdrawal"||!!x.linkedRole):x.kind!=="OC income"&&(!q||x.text.toLowerCase().includes(q)));
  const signed=x=>x===null||x===undefined?"—":(x>0?"+":"")+money(x);
  const intro='<p class="ledger-status">'+esc((mode!=="ledger"&&/^Waiting for shared API budget\b/i.test(historyStatus)?"":historyStatus)||all.length+" observed funds / OC records · newest 200 displayed")+' · Historical coverage incomplete; unknown effects are not booked.</p>';
  if(mode!=="ledger"){
   const warning=historyStatus&&!/^Waiting for shared API budget\b/i.test(historyStatus)&&!/^API coordinator busy\b/i.test(historyStatus)&&!/^Shared API slot busy\b/i.test(historyStatus)?'<p class="ledger-status" role="status">'+esc(historyStatus)+'</p>':"";
   return warning+playerHistory(rows,signed);
  }
  return intro+'<p data-ledger-review-notice role="status">'+esc(reviewError||reviewNotice)+'</p>'+(reviewError?"":reviewPanel())+reconciliationMarkup(all,reviews,reviewError)+confirmedMarkup(all,reviewError,linked)+unmarkedMarkup(all,reviews,reviewError,linked)+'<h3>Observed faction fund movements</h3>'+table(["Time (TCT)","Movement","Amount","Vault change","Player change","Faction change","Category / funding","Detail"],rows.slice(0,200).map(x=>{
   const at=new Date(x.at).toISOString().slice(0,19).replace("T"," ");
   return [at,esc(x.kind),esc(money(x.amount)),esc(signed(x.cashDelta)),esc(signed(x.memberDelta)),esc(signed(x.factionDelta)),reviewError?"Review unavailable":reviewMarkup(x,reviews)+(x.reason?'<p class="ledger-status">'+esc(x.reason)+'</p>':""),esc(x.text)];
  }));
 }
 function historyAge(){
  const now=Date.now(),times=[...historyChecked.values(),...historyLocalAt.values()].filter(x=>Number.isSafeInteger(x)&&x>0&&x<=now);
  return times.length?Math.max(...times):null;
 }
 function historyTitle(){
  const at=historyAge();
  return (at?"Latest successful history observation: "+new Date(at).toISOString().slice(0,19).replace("T"," ")+" TCT. ":"No verified history observation yet. ")+"Sources update independently; history may be incomplete. Newest 200 matching records displayed.";
 }
 function paintHistory(){const form=mounted()?.querySelector("[data-ledger-review-form]");if(!reviewTarget||!form)paint("[data-ledger-history]",transactions);updateAge();}
 function readLocalHistory(s){
  for(const channel of ["funds","crimes"]){
   historyRequest={playerId:s.owner,factionId:s.faction,channel,requestId:"ledger:"+Date.now()+":"+(++historySeq)};
   window.dispatchEvent(new CustomEvent("torn-guide-request-faction-log",{detail:historyRequest}));
  }
 }
 window.addEventListener("torn-guide-faction-log-snapshot",e=>{
  if(!mounted()||!current()||!historyRequest)return;
  let p;try{p=typeof e.detail==="string"?JSON.parse(e.detail):e.detail;}catch{return;}
  const r=tornFactionLog.validateCompanion(p,historyRequest);if(r){historyLocal.set(historyRequest.channel,r.rows);const at=r.coveredAt??r.capturedAt;if(r.rows.length&&Number.isSafeInteger(at)&&at>0&&at<=Date.now())historyLocalAt.set(historyRequest.channel,Math.max(historyLocalAt.get(historyRequest.channel)??0,at));paintHistory();}
 });
 async function restoreHistory(){
  const s=current();if(!s||historyLoaded||historyRestoring||!mounted())return;
  const token=seq;historyRestoring=true;
  try{
   const sources=["depositFunds","giveFunds","crime"];
   const results=await Promise.allSettled(sources.map(source=>tornFactionDataCache.getNews(s,source)));
   if(!current()||token!==seq)return;
   for(let i=0;i<sources.length;i++){
    const r=results[i].status==="fulfilled"?results[i].value:null;
    if(r){historySources.set(sources[i],r.rows);historyChecked.set(sources[i],r.at);if(r.head)historyCoverage[sources[i]]=r.head;}
   }
   if(results.some(r=>r.status==="rejected"))historyStatus="Some saved history unavailable";
   historyLoaded=true;
  }finally{if(token===seq){historyRestoring=false;paintHistory();}}
 }
 async function collectHistory(){
  const s=current();if(!s||!historyLoaded||historyBusy||busy||!mounted()||Date.now()<historyNext)return;
  const token=seq;historyBusy=true;historyNext=Date.now()+10000;
  try{
   readLocalHistory(s);
   const sources=["depositFunds","giveFunds","crime"];

   const source=sources.sort((a,b)=>(historyChecked.get(a)??0)-(historyChecked.get(b)??0))[0];
   if(Date.now()-(historyChecked.get(source)??0)<300000){historyNext=Date.now()+60000;return;}
   const through=Date.now();
   const p=await tornGuideApi.warSettlementRead({kind:"ledgerNews",category:source,faction:s.faction});
   if(token!==seq||!current()||token!==seq)return;
   const rows=tornFactionLog.normalize(p,source),head=tornFactionMoneyHistory.headCoverage(p,rows,through),r=await tornFactionDataCache.putNews(s,source,rows,Date.now(),head);
   if(token!==seq||!current()||token!==seq)return;
   historySources.set(source,r.rows);historyChecked.set(source,r.at);if(r.head)historyCoverage[source]=r.head;historyStatus="";
  }catch(e){if(token===seq){historyStatus=String(e.message??e);if(!e.warWait)historyNext=Date.now()+60000;}}
  finally{if(token===seq){historyBusy=false;paintHistory();}}
 }
 function render(section="ledger",header=null){
  mode=section;
  if(!current())return '<section class="panel">'+(header?header("",true):'<div class="panel-heading"><h2>Ledger</h2></div>')+'<div class="panel-content">Verified faction access and roster required.</div></section>';
  const heading=mode==="reports"?"Financial Reports":mode==="ledger"?"Faction Ledger":'Player Accounts <span class="ledger-player-age" data-ledger-age title="'+esc(observationStatus())+'">- '+esc(playerAge(checked))+'</span>';
  const top=mode==="reports"?'<div data-ledger-totals>'+totals()+'</div><div data-ledger-report-accounts>'+reportAccounts()+'</div>'+reportControls()+backupPanel():mode==="ledger"?'<div data-ledger-totals>'+totals()+'</div><div class="ledger-heading"><h3>Accounts / earmarks</h3><div class="ledger-add-account"><input aria-label="New account name" data-ledger-new-name maxlength="60" placeholder="New account name" value="'+esc(newName)+'"><button type="button" data-ledger-add>Add account</button></div></div><p class="ledger-status" data-ledger-account-error role="status">'+esc(accountError)+'</p><div data-ledger-accounts>'+accountRows()+'</div><div data-ledger-account-audit>'+accountAuditMarkup()+'</div><p class="ledger-status">Persistent local opening earmarks and war allocations are subdivisions of observed faction cash. Shared Ledger not connected; no actual funds are moved. Close or refresh older Guide tabs before editing.</p>':'<div data-ledger-totals>'+playerStatus()+'</div><div data-ledger-players>'+players()+'</div>';
  const search=mode!=="player-accounts"?"":'<div class="ledger-player-search"><input type="search" aria-label="Search player accounts" placeholder="Search name or ID" data-ledger-search value="'+esc(query)+'"></div>';
  return '<section class="panel ledger-workspace" data-ledger-workspace>'+(header?header((mode!=="player-accounts"?"":'<span class="ledger-player-age" data-ledger-age title="'+esc(observationStatus())+'">'+esc(playerAge(checked))+'</span>'+search),busy):'<div class="panel-heading ledger-heading'+(mode==="ledger"?"":" ledger-player-heading")+'"><h2>'+heading+'</h2>'+search+'<button type="button" class="'+(mode==="ledger"?"":"nice-refresh-button ledger-player-refresh")+'" data-ledger-refresh aria-label="Refresh balances" title="Refresh balances" aria-busy="'+busy+'" '+(busy?"disabled":"")+'>'+(mode==="ledger"?"Refresh balances":refreshIcon)+'</button></div>')+'<div class="panel-content">'+top+'</div><div class="panel-heading ledger-heading"><h2>'+ (mode==="reports"?"Financial activity":mode==="ledger"?"Faction fund movements":'Transactions <span class="ledger-player-age" data-ledger-history-age title="'+esc(historyTitle())+'">- '+esc(playerAge(historyAge()))+'</span>')+'</h2></div><div class="panel-content" data-ledger-history>'+transactions()+'</div></section>';
 }
 function paint(sel,fn){const n=mounted()?.querySelector(sel);if(n)n.innerHTML=fn();}
 function playerStatus(){
  const warning=[status==="Waiting for shared API budget."?"":status,cacheStatus&&/failed|unavailable/i.test(cacheStatus)?cacheStatus:"",snapshot?.missing?snapshot.missing+" current balances missing from latest response.":""].filter(Boolean).join(" · ");
  return warning?'<p class="ledger-status" role="status">'+esc(warning)+'</p>':"";
 }
 function updateAge(){
  const age=mounted()?.querySelector("[data-ledger-age]");
  if(age){age.textContent="- "+playerAge(checked);age.title=observationStatus();}
  const history=mounted()?.querySelector("[data-ledger-history-age]");
  if(history){history.textContent="- "+playerAge(historyAge());history.title=historyTitle();}
 }
 function updateTotals(){
  paint("[data-ledger-totals]",mode==="player-accounts"?playerStatus:totals);if(mode==="reports")paint("[data-ledger-report-accounts]",reportAccounts);
  const a=allocation(),g=mounted()?.querySelector("[data-ledger-general]");if(g)g.textContent=money(a.general);
  const transfer=mounted()?.querySelector("[data-ledger-transfer]");if(transfer)transfer.disabled=!!a.error||a.general===null;
  const b=mounted()?.querySelector("[data-ledger-refresh]");if(b){b.disabled=busy;b.setAttribute("aria-busy",String(busy));}
  updateAge();
 }
 function redraw(){updateTotals();paint("[data-ledger-accounts]",accountRows);paint("[data-ledger-account-audit]",accountAuditMarkup);paint("[data-ledger-players]",players);}
 async function restoreBalance(){
  const s=current();if(!s||balanceLoaded||balanceRestoring||balanceDenied)return;
  const token=seq;balanceRestoring=true;
  try{
   const saved=await tornFactionDataCache.getBalance(s,M);
   const live=current();if(token!==seq||!live||balanceDenied)return;
   if(saved&&(!checked||saved.at>checked)){
    const value=M.restoreBalance(saved.record,live,live.rows);
    if(value){snapshot=value.snapshot;checked=value.at;balanceRecord=value.record;balanceRoster=live.rows;cacheStatus="Restored saved snapshot";}
   }
  }catch{if(token===seq)cacheStatus="Saved balance archive unavailable";}
  finally{if(token===seq){balanceRestoring=false;balanceLoaded=true;updateTotals();paint("[data-ledger-players]",players);paintHistory();}}
 }
 async function refresh(){
  const s=current();if(!s||busy||!mounted())return;
  if(!balanceLoaded&&!balanceDenied){const before=seq;await restoreBalance();if(!current()||before!==seq||busy||!mounted()||balanceRestoring)return;}
  const live=current(),token=seq;busy=true;next=Date.now()+10000;status="Reading Torn faction balances…";updateTotals();
  try{
   const data=await tornGuideApi.warSettlementRead({kind:"ledgerBalance",faction:live.faction});
   const verified=current();if(token!==seq||!verified)return;
   const at=Date.now(),candidate=M.balances(data,verified.rows);
   requested=false;balanceDenied=false;
   const record=M.balanceRecord(data,verified.rows,verified,at);
   const merged=M.chooseBalance(balanceRecord,record,verified,verified.rows);
   const observed=M.restoreBalance(merged,verified,verified.rows);
   if(observed&&(!checked||observed.at>=checked)){snapshot=observed.snapshot;checked=observed.at;balanceRecord=observed.record;balanceRoster=verified.rows;}
   status=candidate.missing?"Partial refresh; missing values retained or unknown.":"";
   cacheStatus="Saving balance snapshot…";
   try{
    const saved=await tornFactionDataCache.putBalance(verified,merged,M);
    const active=current();if(token!==seq||!active)return;
    const restored=M.restoreBalance(saved,active,active.rows);
    if(restored&&restored.at>=checked){snapshot=restored.snapshot;checked=restored.at;balanceRecord=restored.record;balanceRoster=active.rows;}
    cacheStatus="Saved to browser archive";
   }catch{if(token===seq)cacheStatus="Balance updated; browser archive save failed.";}
  }catch(e){if(token===seq){
   requested=!!e.warWait;
   const denied=[401,403].includes(e?.httpStatus)||[1,2,7,10,13,16,18].includes(e?.tornCode)||e?.factionDenied===true;
   if(denied){snapshot=null;checked=null;balanceRecord=null;balanceRoster=null;balanceDenied=true;status="Balance access denied; saved values hidden.";cacheStatus="";}
   else status=e?.warWait?"Waiting for shared API budget.":"Refresh unavailable; keeping last observed balances.";
  }}
  finally{if(token===seq){busy=false;updateTotals();paint("[data-ledger-players]",players);paintHistory();}}
 }
 function wire(view){
  if(view.dataset.ledgerWired)return;view.dataset.ledgerWired="1";
  view.addEventListener("click",async e=>{
   if(!mounted()||!current())return;const b=e.target.closest("[data-ledger-refresh],[data-ledger-add],[data-ledger-remove],[data-ledger-opening],[data-ledger-transfer],[data-ledger-reverse],[data-ledger-audit-page],[data-ledger-sort],[data-ledger-review],[data-ledger-review-save],[data-ledger-review-cancel],[data-ledger-unmarked-page],[data-ledger-reconcile-page],[data-ledger-link-confirm],[data-ledger-link-unlink],[data-ledger-linked-page],[data-report-apply],[data-financial-backup-action]");if(!b)return;
   if(b.hasAttribute("data-financial-backup-action")){b.disabled=true;try{await financialBackup(b.dataset.financialBackupAction);}finally{b.disabled=false;}return;}
   if(b.hasAttribute("data-report-apply")){applyReportFilters();return;}
   if(mode==="reports"&&!b.hasAttribute("data-ledger-refresh"))return;
   if(b.hasAttribute("data-ledger-audit-page")){auditPage+=Number(b.dataset.ledgerAuditPage);paint("[data-ledger-account-audit]",accountAuditMarkup);mounted()?.querySelector("[data-ledger-account-audit] details")?.setAttribute("open","");return;}
   if(b.hasAttribute("data-ledger-reverse")){b.disabled=true;try{await reverseTransfer(b.dataset.ledgerReverse);}finally{b.disabled=false;}return;}
   if(b.hasAttribute("data-ledger-transfer")){b.disabled=true;try{await transferAccount();}finally{b.disabled=false;}return;}
   if(b.hasAttribute("data-ledger-linked-page")){if(!reviewTarget){linkedPage+=Number(b.dataset.ledgerLinkedPage);paintHistory();}return;}
   if(b.hasAttribute("data-ledger-link-confirm")||b.hasAttribute("data-ledger-link-unlink")){b.disabled=true;try{await changeLink(b.hasAttribute("data-ledger-link-confirm")?"confirm":"unlink",b.dataset.ledgerLinkConfirm??b.dataset.ledgerLinkUnlink);}finally{b.disabled=false;}return;}
   if(b.hasAttribute("data-ledger-reconcile-page")){if(!reviewTarget){reconciliationPage+=Number(b.dataset.ledgerReconcilePage);paintHistory();}return;}
   if(b.hasAttribute("data-ledger-unmarked-page")){if(!reviewTarget){unmarkedPage+=Number(b.dataset.ledgerUnmarkedPage);paintHistory();}return;}
   if(b.hasAttribute("data-ledger-review")){const row=uniqueReviewRow(b.dataset.ledgerReview);if(!row)return;try{reviewRevision=revisionFor(row);reviewTarget=b.dataset.ledgerReview;reviewNotice="";paint("[data-ledger-history]",transactions);mounted()?.querySelector("[data-ledger-review-form]")?.scrollIntoView?.({block:"nearest"});}catch(err){reviewNotice=String(err.message??err);}return;}
   if(b.hasAttribute("data-ledger-review-cancel")){reviewTarget=null;reviewRevision=null;reviewNotice="";paintHistory();return;}
   if(b.hasAttribute("data-ledger-review-save")){b.disabled=true;try{await saveReview();}finally{b.disabled=false;}return;}
   if(b.hasAttribute("data-ledger-sort")){
    const field=b.dataset.ledgerSort;if(!["name","id","money","points"].includes(field)||mode==="ledger")return;
    playerDirection=playerSort===field&&playerDirection==="asc"?"desc":"asc";playerSort=field;
    const groupIndex=Array.from(mounted()?.querySelectorAll("[data-ledger-sort=\""+field+"\"]")??[]).indexOf(b);
    paint("[data-ledger-players]",players);
    const controls=mounted()?.querySelectorAll("[data-ledger-sort=\""+field+"\"]");(controls?.[Math.max(0,groupIndex)]??controls?.[0])?.focus({preventScroll:true});return;
   }
   if(b.hasAttribute("data-ledger-refresh")){requested=true;next=0;void refresh();}
   else if(b.hasAttribute("data-ledger-add")||b.hasAttribute("data-ledger-remove")||b.hasAttribute("data-ledger-opening")){
    b.disabled=true;try{await changeAccount(b.hasAttribute("data-ledger-add")?"create":b.hasAttribute("data-ledger-remove")?"remove":"opening",b.dataset.ledgerRemove??b.dataset.ledgerOpening??newName);}finally{b.disabled=false;}
   }
  });
  view.addEventListener("change",e=>{if(!mounted()||!current()||mode!=="reports")return;const t=e.target;if(t.hasAttribute("data-report-preset")&&t.value!=="custom")applyReportFilters(Number(t.value));else if(t.hasAttribute("data-report-start")||t.hasAttribute("data-report-end")){const p=mounted()?.querySelector("[data-report-preset]");if(p)p.value="custom";}});
  view.addEventListener("input",e=>{
   if(!mounted()||!current())return;const t=e.target;
   if(t.hasAttribute("data-ledger-search")){query=t.value;paint("[data-ledger-players]",players);paintHistory();return;}
   if(t.hasAttribute("data-ledger-new-name")){newName=t.value;return;}

  });
 }
 // Other tabs may apply the same local earmark journal. Do not replace a focused edit.
 let earmarkRedraw=false;
 window.addEventListener("storage",e=>{const s=current(),v=mounted();if(!s||!v||!["ledger","reports"].includes(mode)||e.key!==null&&e.key!=="torn-guide:war-earmarks:v1:"+JSON.stringify([s.owner,s.faction])&&!(mode==="reports"&&e.key==="torn-guide:war-payout-reviews:v1:"+JSON.stringify([s.owner,s.faction])))return;if(mode==="reports"){updateTotals();paintHistory();return;}const panel=v.querySelector("[data-ledger-accounts]");if(panel?.contains(document.activeElement)){earmarkRedraw=true;updateTotals();}else redraw();paintHistory();});
 function tick(){
  const was=scope,s=current();if(was!==scope&&mounted()){const v=mounted();v.innerHTML='<div class="panel-content">Faction access changed. Reopen Ledger.</div>';return;}
  if(!s||!mounted()||document.visibilityState!=="visible")return;
  if(earmarkRedraw&&!mounted()?.querySelector("[data-ledger-accounts]")?.contains(document.activeElement)){earmarkRedraw=false;if(mode==="ledger")redraw();}
  updateAge();
  if(!historyLoaded&&!historyRestoring)void restoreHistory();
  if(!balanceLoaded&&!balanceDenied){if(!balanceRestoring)void restoreBalance();return;}
  if(!busy&&requested&&Date.now()>=next){void refresh();return;}
  if(!busy&&!requested)void collectHistory();
 }
 // Read-only account directory for payout drafts; no balance or ledger posting.
 function accountNames(){try{if(!current())return null;localWarRows();return accounts.map(x=>x.name);}catch{return null;}}
 return {render,wire,tick,accountNames,warAllocationStatus,applyWarAllocation};
})();
