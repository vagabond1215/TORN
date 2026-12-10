"use strict";
// Review-only settlement; API evidence persisted in scoped browser archive.
const tornWarSettlementUi=(()=>{
 const M=tornWarSettlement,esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const fmt=x=>x===null||x===undefined?"—":Number(x).toLocaleString("en-US",{maximumFractionDigits:2}),money=x=>x===null||x===undefined?"—":"$"+fmt(x);
 const date=x=>new Date(x*1000).toISOString().slice(0,16).replace("T"," ")+" TCT";
 const field=(attr,value,placeholder="",type="number")=>'<input '+attr+' type="'+type+'" '+(type==="number"?'min="0" step="any" ':'')+'value="'+esc(value)+'" placeholder="'+esc(placeholder)+'">';
 // Group whole-dollar input without numeric coercion or moving the caret to the end.
 function saleDigits(value){return String(value).trim().replace(/^\$/,"").replaceAll(",","");}
 function formatSale(value,caret=String(value).length){
  const raw=String(value),digits=saleDigits(raw);
  if(!/^\d*$/.test(digits))return {value:raw,caret};
  const formatted=digits.replace(/\B(?=(\d{3})+(?!\d))/g,",");
  const before=(raw.slice(0,caret).match(/\d/g)??[]).length;
  let pos=0,count=0;
  while(pos<formatted.length&&count<before){if(/\d/.test(formatted[pos]))count++;pos++;}
  if(caret===raw.length)pos=formatted.length;
  return {value:formatted,caret:pos};
 }
 function parseSale(value){const raw=saleDigits(value);return /^\d+$/.test(raw)&&Number.isSafeInteger(Number(raw))?Number(raw):null;}
 const table=(heads,rows,cls="")=>'<div class="faction-table-scroll"><table class="faction-table '+cls+'"><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
 let scope=null,seq=0,history=null,apiHistory=null,archiveHistory=[],indexLoaded=false,restoredSelection=null,mainLocal=null,selected="",war=null,jobs=[],done=[],attacks=[],news=[],chains=[],chainFailed=false,local=null,request=null,requestSeq=0,localNext=0,next=0,busy=false,paused=false,status="",historyFailed=false,fast=false,cacheNotice="",cachedPages=0,forceHistory=false,saleAliases=new Map(),saleNotice="",selectionRestored=false,drafts=new Map(),detailsOpen=false,historyReadAt=0;
 const fresh=()=>({sale:"",gross:null,saleSavedAt:0,marketEnd:null,marketEndSavedAt:0,xanaxBasis:null,xanaxBasisSavedAt:0,actualXanax:null,actualXanaxSavedAt:0,taxSavedAt:0,adjustmentsSavedAt:0,tax:"20",adjustments:[],stock:"",price:"",budgets:[],savedBudgets:[],budgetsAt:0,budgetDirty:false,budgetNotice:""});
 function draft(){if(!drafts.has(selected))drafts.set(selected,fresh());return drafts.get(selected);}
 function clearData(){restoredSelection=null;cachedPages=0;war=null;jobs=[];done=[];attacks=[];news=[];chains=[];chainFailed=false;paused=false;status="";next=0;}
 function cacheScope(){const a=tornGuideApi.factionAccess();return !a.stale&&Array.isArray(a.snapshot?.rows)?a.snapshot:null;}
 function sync(){
  const snap=tornGuideApi.factionAccess().snapshot,k=snap?JSON.stringify([snap.owner,snap.faction,snap.connection]):null;
  if(scope!==k){scope=k;seq++;history=null;apiHistory=null;archiveHistory=[];indexLoaded=false;mainLocal=null;selected="";clearData();local=request=null;localNext=0;historyFailed=false;fast=false;cacheNotice="";forceHistory=false;saleAliases=new Map();saleNotice="";selectionRestored=false;busy=false;drafts=new Map();detailsOpen=false;}
  return snap;
 }
 const mounted=()=>location.hash==="#faction-management"?document.querySelector("[data-war-workspace]"):null;
 const chosen=()=>history?.find(x=>String(x.id)===selected);
 // Financial input storage does not require a downloaded roster or API slot.
 // Current faction permission is still required; recipient validation uses roster.
 function financialScope(){const a=tornGuideApi.factionAccess(),s=a.snapshot;return !a.stale&&s&&Number.isSafeInteger(s.owner)&&s.owner>0&&Number.isSafeInteger(s.faction)&&s.faction>0?s:null;}
 function restoreSale(){
  const snap=financialScope();if(!snap||!chosen())return false;
  const d=draft();let changed=false;
  try{
   const saved=tornWarSaleStore.load(localStorage,snap,selected,saleAliases.get(selected)??[]);
   if(!saved)return false;
   if((saved.grossAt??0)>d.saleSavedAt){
    const editing=d.sale!==""&&d.sale!==(d.gross===null?"":fmt(d.gross));
    d.gross=saved.gross;d.saleSavedAt=saved.grossAt;
    if(!editing)d.sale=fmt(saved.gross);
    changed=true;
   }
   if((saved.marketEndAt??0)>d.marketEndSavedAt){d.marketEnd=saved.marketEnd;d.marketEndSavedAt=saved.marketEndAt;changed=true;}
   if((saved.xanaxBasisAt??0)>d.xanaxBasisSavedAt){d.xanaxBasis=saved.xanaxBasis;d.xanaxBasisSavedAt=saved.xanaxBasisAt;changed=true;}
   if((saved.actualXanaxAt??0)>d.actualXanaxSavedAt){d.actualXanax=saved.actualXanax;d.actualXanaxSavedAt=saved.actualXanaxAt;changed=true;}
   if((saved.taxAt??0)>d.taxSavedAt){d.tax=saved.tax;d.taxSavedAt=saved.taxAt;changed=true;}
   if((saved.adjustmentsAt??0)>d.adjustmentsSavedAt){d.adjustments=saved.adjustments.map(x=>({...x}));d.adjustmentsSavedAt=saved.adjustmentsAt;changed=true;}
   if((saved.budgetsAt??0)>d.budgetsAt){d.savedBudgets=saved.budgets;d.budgetsAt=saved.budgetsAt;if(!d.budgetDirty)d.budgets=[];changed=true;}
   if(changed)saleNotice="";
   return changed;
  }catch(e){saleNotice="Saved settlement unavailable: "+String(e.message??e);return false;}
 }
 function persistFinancial(patch){
  const snap=financialScope(),d=draft();
  if(!snap||!chosen()){saleNotice="Select a war with verified faction access before saving.";return false;}
  try{
   const saved=tornWarSaleStore.savePatch(localStorage,snap,selected,patch,saleAliases.get(selected)??[]);
   if(Object.hasOwn(patch,"gross")){d.gross=saved.gross;d.saleSavedAt=saved.grossAt;d.sale=fmt(saved.gross);}
   if(Object.hasOwn(patch,"marketEnd")){d.marketEnd=saved.marketEnd;d.marketEndSavedAt=saved.marketEndAt;}
   if(Object.hasOwn(patch,"xanaxBasis")){d.xanaxBasis=saved.xanaxBasis;d.xanaxBasisSavedAt=saved.xanaxBasisAt;}
   if(Object.hasOwn(patch,"actualXanax")){d.actualXanax=saved.actualXanax;d.actualXanaxSavedAt=saved.actualXanaxAt;}
   if(Object.hasOwn(patch,"tax"))d.taxSavedAt=saved.taxAt;
   if(Object.hasOwn(patch,"adjustments"))d.adjustmentsSavedAt=saved.adjustmentsAt;
   if(Object.hasOwn(patch,"budgets")){d.savedBudgets=saved.budgets;d.budgetsAt=saved.budgetsAt;d.budgetDirty=false;}
   saleNotice=Object.hasOwn(patch,"gross")?"Sale value saved.":"Settlement inputs saved.";return true;
  }catch(e){saleNotice="Settlement not saved: "+String(e.message??e);return false;}
 }
 function setSale(){const value=parseSale(draft().sale);if(value===null){saleNotice="Enter a whole-dollar sale value.";return false;}return persistFinancial({gross:value});}
 function rememberWar(){
  const snap=financialScope();if(!snap||!chosen())return;
  try{tornWarSaleStore.rememberSelection(sessionStorage,snap,selected);}catch{}
 }
 function restoreWarSelection(){
  const snap=financialScope();if(!snap||selectionRestored)return false;
  try{
   const id=tornWarSaleStore.recallSelection(sessionStorage,snap);
   if(!id){selectionRestored=true;return false;}
   if(!history?.some(x=>String(x.id)===id))return false;
   selectionRestored=true;
   if(id===selected)return false;
   selected=id;clearData();saleNotice="";restoreSale();return true;
  }catch{selectionRestored=true;return false;}
 }
 function mergeHistory(){
  const snap=tornGuideApi.factionAccess().snapshot;if(!snap)return;
  const data=tornGuideApi.state?.data,names=tornFactionLog.factionNames(snap,data);
  const cached=data?.factionRankedWars;
  let api=apiHistory;
  if(api===null&&cached)try{api=M.history(cached,snap.faction,Date.now()/1000,true);}catch{}
  const retained=new Map(archiveHistory.filter(x=>x.end!==null).map(x=>[x.id,x]));
  for(const x of api??[])retained.set(x.id,x);
  api=[...retained.values()];
  const localRows=M.logHistory(mainLocal?.rows??[],names);
  const old=chosen(),matched=old?.local?M.matchHistory(old,api??[]):null;
  for(const row of localRows){const match=M.matchHistory(row,api??[]);if(match){const id=String(match.id),aliases=saleAliases.get(id)??[];if(!aliases.includes(String(row.id)))saleAliases.set(id,[...aliases,String(row.id)]);const fs=financialScope();if(fs)try{tornWarSaleStore.link(localStorage,fs,row.id,id);}catch(e){saleNotice="War link not saved: "+String(e.message??e);}}}
  if(typeof tornWarPayoutVerification!=="undefined")tornWarPayoutVerification.note(api);
  history=[...(api??[]),...localRows.filter(x=>!M.matchHistory(x,api??[]))].sort((a,b)=>(b.end===null)-(a.end===null)||(b.end??b.start)-(a.end??a.start));
  if(matched){const prev=selected;selected=String(matched.id);if(drafts.has(prev)&&!drafts.has(selected))drafts.set(selected,drafts.get(prev));clearData();saleNotice="";restoreSale();rememberWar();paintFinance();}
  else if(!history.some(x=>String(x.id)===selected)){const id=history.length?String(history[0].id):"";if(id!==selected){selected=id;clearData();saleNotice="";restoreSale();paintFinance();}}
  else if(restoreSale())paintFinance();
  if(restoreWarSelection())paintFinance();
  const current=chosen();if(war?.provisional&&current?.end!==null&&current?.id===war.warId&&!current.local){war=null;jobs=[];done=[];restoredSelection=null;chainFailed=false;paused=false;next=0;}
 }
 function seedLocal(){
  if(!mainLocal)mainLocal=tornFactionLog.archive("main");
  if(!local)local=tornFactionLog.archive("armory");
  mergeHistory();
 }
 const complete=kind=>!!war&&M.coverage(war,done)[kind]?.complete===true;
 function observed(){
  const c=chosen(),snap=sync();if(!c||!snap)return null;
  const bounds=war??{...c,end:c.end??Math.floor(Date.now()/1000),members:[],faction:snap.faction};
  const s=M.summarize(bounds,attacks,news,snap.rows??[]);
  const evidence=local?.capturedAt&&bounds.end>=bounds.start-172800?M.localXanax(bounds,local):null;
  const useLocal=!complete("armory")&&evidence!==null&&evidence.windowRows>0;
  let rows=[...s.members,...s.unassigned].map(x=>({...x}));
  if(useLocal){
   rows=rows.filter(x=>x.id!==null).map(x=>({...x,xanax:0}));
   const names=new Map();
   for(const x of [...rows,...(snap.rows??[])]){if(!x.id||!x.name)continue;const k=x.name.toLowerCase();if(!names.has(k))names.set(k,new Map());names.get(k).set(x.id,x);}
   for(const x of evidence.byName){const matches=names.get(x.name.toLowerCase()),person=matches?.size===1?[...matches.values()][0]:null,row=person?rows.find(m=>m.id===person.id):null;
    if(row)row.xanax=x.total;else rows.push({id:person?.id??null,name:person?.name??x.name,hits:0,assists:0,attempts:0,losses:0,respect:0,reportedHits:null,xanax:x.total});}
  }
  const official=!!war&&!war.provisional&&Array.isArray(war.members)&&war.members.every(x=>Number.isSafeInteger(x.reportedHits)&&x.reportedHits>=0);
  rows=M.settlementRows(rows,official).filter(x=>x.attempts||x.reportedHits>0||x.hits||x.assists||x.xanax).sort((a,b)=>b.hits-a.hits||b.assists-a.assists||b.xanax-a.xanax||a.name.localeCompare(b.name));
  const knownArmory=complete("armory")||useLocal||news.length>0,knownAttacks=complete("attacks")||attacks.length>0;
  return {s,rows,evidence,useLocal,knownArmory,totalXanax:knownArmory?(useLocal?evidence.total:s.totalXanax):null,knownAttacks,knownHits:official||knownAttacks,official,ready:official||(!c.local&&knownAttacks&&rows.some(x=>Number.isSafeInteger(x.id)&&x.id>0&&x.hits>0)),price:draft().xanaxBasis?.end===c.end?draft().xanaxBasis.price:M.marketPrice(tornGuideApi.state?.data?.itemCatalog,206)};
 }
 function roster(){const a=tornGuideApi.factionAccess();return !a.stale&&Array.isArray(a.snapshot?.rows)?a.snapshot.rows:[];}
 function adjustments(){return M.validateAdjustments(draft().adjustments,roster());}
 function payout(o){
  const d=draft();try{adjustments();}catch(e){return {result:null,error:String(e.message??e)};}if(!o?.ready||d.gross===null)return {result:null,error:""};
  try{if(d.tax.trim()==="")throw Error("Enter tax rate.");return {result:M.pay({gross:d.gross,taxBps:Math.round(Number(d.tax)*100),adjustments:adjustments(),members:o.rows.filter(x=>x.id!==null)}),error:""};}
  catch(e){return {result:null,error:String(e.message??e)};}
 }
 function selector(){return '<div class="war-inline"><label class="war-select-label">War<select data-war-history-select '+(busy?"disabled":"")+'><option value="" '+(!selected?"selected":"")+'>Select ranked war</option>'+(history??[]).map(x=>'<option value="'+x.id+'" '+(String(x.id)===selected?"selected":"")+'>'+esc((x.end===null?x.result:new Date(x.end*1000).toISOString().slice(0,10)+" · "+x.result)+" · "+x.opponentName+(x.local?" · local news":" · #"+x.id))+'</option>').join("")+'</select></label><button type="button" data-war-fast>'+ (fast?"Stop fast fetch":"Fetch war logs")+'</button></div>';}
 const adjTotal=()=>draft().adjustments.reduce((n,x)=>n+(Number(x.amount)||0),0);
 function recipient(i,value){
  const choices=M.adjustmentRecipients(roster()),valid=choices.some(x=>String(x.id)===String(value));
  return '<select data-war-adjust="'+i+':to" aria-label="Adjustment recipient" '+(!choices.length?'disabled':'')+'><option value="" '+(!value?"selected":"")+'>'+(!choices.length?"Roster unavailable":"Select faction member")+'</option>'+(value&&!valid?'<option value="'+esc(value)+'" selected disabled>Invalid member ['+esc(value)+']</option>':'')+choices.map(x=>'<option value="'+x.id+'" '+(String(x.id)===String(value)?"selected":"")+'>'+esc(x.name+" ["+x.id+"]")+'</option>').join("")+'</select>';
 }
 const flowValue=(label,value,cls="",tip="")=>'<div class="war-flow-value '+cls+'"'+(tip?' title="'+esc(tip)+'"':'')+'><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>';
 const op=s=>'<span class="war-flow-op" aria-hidden="true">'+esc(s)+'</span>';
 const equation=(...parts)=>'<div class="war-flow-equation">'+parts.join("")+'</div>';
 function saleBreakdown(gross,sample){return M.saleComparison(gross,sample);}
 function selectedMarket(){
  const d=draft(),c=chosen();
  return c?.end&&d.marketEnd?.end===c.end?d.marketEnd:null;
 }
 function captureMarket(){
  if(!financialScope()||!chosen()?.end||!war||war.provisional||war.end!==chosen().end||selectedMarket()||draft().marketEndSavedAt)return false;
  const st=tornGuideApi.state;
  if(st.errors?.itemCatalog)return false;
  const sample=M.endMarketSample(war,st.data?.itemCatalog,st.fetchedAt?.itemCatalog);
  return sample?persistFinancial({marketEnd:sample}):false;
 }
 function captureXanaxBasis(){
  const c=chosen(),d=draft(),st=tornGuideApi.state,at=st.fetchedAt?.itemCatalog;
  if(!financialScope()||!c?.end||!war||war.provisional||war.end!==c.end||d.xanaxBasis||d.gross===null||!complete("armory")||st.errors?.itemCatalog||!Number.isSafeInteger(at)||at<=0||at>Date.now()||Date.now()-at>900000)return false;
  const o=observed(),p=payout(o).result,price=M.marketPrice(st.data?.itemCatalog,206);
  if(!p||!Number.isSafeInteger(price)||price<=0)return false;
  return persistFinancial({xanaxBasis:{price,end:c.end,at}});
 }
 function flowData(d,o,p){
  const price=o?.price,use=o?.totalXanax;
  const usage=Number.isSafeInteger(use)&&use>=0?(use===0?0:Number.isSafeInteger(price)&&price>0&&Number.isSafeInteger(use*price)?use*price:null):null;
  const result=p?M.usageProfit(p.cut,use,price):null;
  return {usage,profit:result?.profit??null};
 }
 function payoutFlow(d,o,p,armoryComplete=false,side="both"){
  const v=flowData(d,o,p),tax=tornWarSaleStore.validTax(d.tax)?Number(d.tax):null;
  const f=(label,n,cls="",tip="")=>flowValue(label,money(n),cls,tip);
  const faction='<div class="war-branch-values war-faction-values" aria-label="Faction calculation">'+
   f((o?.official?"Faction cut":"Faction cut (est.)")+(tax===null?"":" · "+fmt(tax)+"%"),p?.cut??null)+
   flowValue("Xanax used"+(armoryComplete?"":" (observed)"),fmt(o?.totalXanax??null))+
   f("Xanax cost"+(d.xanaxBasis?" · saved":""),v.usage,"war-flow-deduction","Faction Xanax used from 48 hours before war through war end; saved allocation valuation when available.")+
   f(o?.official&&armoryComplete?"Net profit / allocation pool":"Net profit / allocation pool (est.)",v.profit,"war-flow-result","Faction cut minus Xanax cost; total unallocated faction proceeds before account allocations.")+'</div>';
  const hits=p?.totalHits??(o?.knownHits?o.rows.reduce((n,r)=>n+(r.hits??0),0):null);
  const players='<div class="war-branch-values war-player-values" aria-label="Player calculation">'+
   f((o?.official?"Player cut":"Player cut (est.)")+(tax===null?"":" · "+fmt(100-tax)+"%"),p?.pool??null)+
   flowValue(o?.official?"Total hits (report)":"Total hits",fmt(hits))+
   f(o?.official?"Per hit":"Per hit (est.)",p?.perHit??null,"war-flow-result war-per-hit","Player cut divided by eligible hits; individual payouts use exact whole-dollar allocation.")+'</div>';
  return side==="faction"?faction:side==="players"?players:faction+players;
 }
 function adjustedMarkup(){
  const p=payout(observed()).result;
  // Only use the existing validated settlement calculation for financial results.
  // Before a report arrives, show a validated pre-tax subtotal independently.
  let net=p?.net??null;
  if(!p&&draft().gross!==null)try{const total=adjustments().reduce((n,x)=>n+Number(x.amount),0);if(Number.isSafeInteger(total)&&total>=0&&total<=draft().gross)net=draft().gross-total;}catch{}
  return flowValue("Adjusted sale",money(net),"war-flow-result","Confirmed cache sale less pre-tax adjustments.");
 }
 function branchValues(side){return payoutFlow(draft(),observed(),payout(observed()).result,complete("armory"),side);}
 function financial(){
  if(!chosen()||!financialScope())return '<p class="war-status">Select a war with verified faction access to edit settlement inputs.</p>';
  const d=draft(),rows=d.adjustments.map((a,i)=>[recipient(i,a.to),field('data-war-adjust="'+i+':amount"',a.amount,"0"),field('data-war-adjust="'+i+':why"',a.why,"Reason","text"),'<button type="button" data-war-remove="'+i+'" aria-label="Remove adjustment">×</button>']);
  return '<div class="war-finance war-compact-finance"><div class="war-sale-tax-row"><div class="war-flow-input"><label for="war-sale-value">Cache sale value ($)</label><div class="war-flow-sale-input">'+field('id="war-sale-value" data-war-sale inputmode="numeric"',d.sale,"Torn dollars","text")+'<button type="button" data-war-set-sale>Set</button></div></div><label class="war-flow-input war-tax"><small>Tax (%)</small>'+field("data-war-tax",d.tax)+'</label></div>'+
   '<div class="war-pretax-row"><div class="war-flow-input war-adjustment-control"><small>Adjustments</small><div class="war-flow-sale-input"><strong data-war-adj-total>'+money(adjTotal())+'</strong><button type="button" data-war-add>Add line item</button></div></div><div data-war-adjusted>'+adjustedMarkup()+'</div></div>'+(rows.length?table(["To","Amount","Reason",""],rows,"war-adjust-table"):"")+'</div>';
 }
 function metrics(){
  const o=observed(),d=draft(),p=payout(o),c=chosen();
  return (saleNotice?'<div class="war-sale-note" role="status">'+esc(saleNotice)+'</div>':"")+'<small class="war-status" role="status">'+esc(p.error||status||(cacheNotice?cacheNotice:cachedPages&&war&&!jobs.length?"Restored saved war · "+cachedPages+" cached reads":fast?"Fast war collection · up to 15 requests/min":c?.local?"Local news dates · awaiting verified war report":c?.end===null?"Current war · provisional":!o?.ready?"Collecting war records…":"Draft · review before paying"))+'</small>';
 }
 // Torn's native Give to User prefill URL (no submission, API call or balance mutation).
 function payoutUrl(id,amount){
  if(!Number.isSafeInteger(id)||id<=0||!Number.isSafeInteger(amount)||amount<=0)return null;
  return "https://www.torn.com/factions.php?step=your#/tab=controls&option=give-to-user&addMoneyTo="+id+"&money="+amount;
 }
 function attemptKey(s,c,id){
  if(!Number.isSafeInteger(s?.owner)||s.owner<=0||!Number.isSafeInteger(s?.faction)||s.faction<=0||c?.local||!Number.isSafeInteger(c?.id)||c.id<=0||!Number.isSafeInteger(c.end)||c.end<=0||!Number.isSafeInteger(id)||id<=0)throw Error("Verified completed war required.");
  return "torn-guide:payout-attempt:v1:"+JSON.stringify([s.owner,s.faction,c.id,c.end,id]);
 }
 function payoutAttempt(storage,s,c,id){
  const raw=storage.getItem(attemptKey(s,c,id));if(raw===null)return null;
  const v=JSON.parse(raw);if(!Number.isSafeInteger(v?.amount)||v.amount<=0||!Number.isSafeInteger(v.at)||v.at<=0)throw Error("Invalid payout attempt marker.");
  return v;
 }
 function rememberAttempt(storage,s,c,id,amount,at=Date.now()){
  if(!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(at)||at<=0)throw Error("Invalid payout attempt.");
  if(payoutAttempt(storage,s,c,id))return false;
  storage.setItem(attemptKey(s,c,id),JSON.stringify({amount,at}));return true;
 }
 function clearAttempt(storage,s,c,id){storage.removeItem(attemptKey(s,c,id));}
 function payoutReview(id,amount){
  try{
   const s=financialScope(),c=chosen();
   if(!s||!c||c.local||!c.end||!Number.isSafeInteger(id)||id<=0||!Number.isSafeInteger(amount)||amount<=0)return {state:"unavailable"};
   return tornWarPayoutEvidence.reviewStatus(localStorage,s,c,id,amount,tornFactionLedgerModel.linkedWithdrawals(localStorage,s));
  }catch(e){return {state:"unavailable",error:String(e.message??e)};}
 }
 function trackingFor(id,amount,record){
  try{
   const attempt=payoutAttempt(sessionStorage,financialScope(),chosen(),id);
   const evidence=typeof tornWarPayoutEvidence!=="undefined"?tornWarPayoutEvidence.match(record,id,amount):null;
   return {attempt,matched:evidence?.state==="matched",review:payoutReview(id,amount)};
  }catch{return {unavailable:true};}
 }
 function payoutShortcut(member,allocation,allowed,tracking=null){
  const url=allowed?payoutUrl(member.id,allocation?.payout):null;
  if(!url)return '<span class="war-payout-unavailable" title="Requires a positive calculated payout and a verified current faction member">—</span>';
  const label="Open Torn Add to balance for "+member.name+" ["+member.id+"] · "+money(allocation.payout)+"; review and submit manually";
  if(tracking?.review?.credit)return '<span class="war-verified" title="War credit already reviewed; use evidence correction before another Give">'+(tracking.review.state==="discrepancy"?"Review required":"✓ Credited")+'</span>';
  if(tracking?.review?.state==="unavailable"||tracking?.unavailable)return '<span class="war-payout-unavailable" title="Attempt tracking unavailable; reload before retrying">—</span>';
  if(tracking?.attempt){
   const changed=tracking.attempt.amount!==allocation.payout,matched=tracking.matched&&!changed;
   const note=changed?"Previous Give amount differs: "+money(tracking.attempt.amount)+". Reconcile before retry.":matched?"Give opened; observed balance increase matches, not proof of payment.":"Give opened; awaiting balance evidence. Not proof of payment.";
   return '<span class="war-give-attempt" title="'+esc(note)+'" aria-label="'+esc(note)+'">✓</span> <button type="button" data-war-attempt-reset="'+member.id+'" title="Reset only if payment was not made; review Torn first" aria-label="Reset payout attempt for '+esc(member.name)+'">Reset</button>';
  }
  return '<a class="war-payout-link" data-war-give="'+member.id+'" data-war-give-amount="'+allocation.payout+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" title="'+esc(label)+'" aria-label="'+esc(label)+'">Give <span aria-hidden="true">↗</span></a> <button type="button" data-war-attempt-reset="'+member.id+'" hidden title="Reset only if payment was not made; review Torn first" aria-label="Reset payout attempt for '+esc(member.name)+'">Reset</button>';
 }
 function verification(){return typeof tornWarPayoutVerification==="undefined"?{record:null,error:"",busy:false}:tornWarPayoutVerification.state(chosen());}
 function verificationBar(){
  const c=chosen();if(!c||c.local||!c.end)return "";
  const v=verification(),r=v.record;
  return '<div class="war-verify-bar"><span>'+esc(r?"Baseline "+new Date(r.baseline.at).toISOString().slice(0,16).replace("T"," ")+" TCT · "+(r.mode==="manual"?"manual / late":"first observed after war")+" · checked "+new Date(r.checked).toISOString().slice(11,16):"No end-of-war balance baseline")+'</span><button type="button" data-war-verify '+(v.busy?"disabled":"")+'>'+(r?"Check balances":"Capture baseline")+'</button></div>'+(v.error?'<small class="war-status">'+esc(v.error)+'</small>':"")+'<small class="war-status">Give ✓ = opened payout form, not submitted or verified. Check column ✓ = observed balance increase at least equal to payout, not proof of payment. Review log evidence separately: credit adds to the player account; cash is a separate linked withdrawal. A log without a war ID requires manual attribution. Open Ledger to collect funds history, then review here.</small>';
 }
 function checkMarkup(record,id,amount){
  if(typeof tornWarPayoutEvidence==="undefined")return "—";
  const x=tornWarPayoutEvidence.match(record,id,amount);
  return x.state==="matched"?'<span class="war-verified" title="'+esc("Observed increase $"+x.delta+"; other deposits may contribute")+'" aria-label="Balance increase matches payout">✓</span>':x.state==="pending"?'<span title="'+esc("Observed change $"+x.delta)+'">○</span>':"—";
 }
 function payoutReviewAudit(){
  const s=financialScope(),w=chosen();if(!s||!w||w.local||!w.end)return "";
  try{
   const all=tornWarPayoutEvidence.reviews(localStorage,s),targets=new Map(all.map(x=>[x.id,x])),rows=all.filter(x=>x.kind==="revoke"?targets.get(x.target)?.warId===w.id:x.warId===w.id);
   if(!rows.length)return "";
   return '<details data-war-payout-audit><summary>War payout attribution history ('+rows.length+')</summary>'+table(["Time (TCT)","Action","Member","Amount","Evidence / reason"],rows.slice().reverse().slice(0,50).map(x=>{
    const t=x.kind==="revoke"?targets.get(x.target):x,detail=t.kind==="credit"?t.credit.text:t.cash.text+" / "+t.debit.text;
    return [esc(new Date(x.at).toISOString()),esc(x.kind==="revoke"?"Corrected "+t.kind:x.kind+" attributed"),esc(t.member+" ["+t.memberId+"]"),esc(money(t.amount)),esc(detail+" · "+x.note)];
   }),"war-member-table")+(rows.length>50?'<small>Showing latest 50 audit entries; older evidence remains stored locally.</small>':"")+'</details>';
  }catch(e){return '<small class="war-status">'+esc(String(e.message??e))+'</small>';}
 }
 function payoutReviewMarkup(member,amount,allowed){
  if(!allowed||!Number.isSafeInteger(amount)||amount<=0)return "—";
  const r=payoutReview(member.id,amount);
  if(r.state==="unavailable")return '<span title="'+esc(r.error??"Verified payout required")+'">Unavailable</span>';
  const label=r.state==="cash-reviewed"?"Cash attribution saved · recheck retained evidence in Reports":r.state==="credit-reviewed"?"Credit attributed · cash unverified":r.state==="discrepancy"?"Payout changed · review required":r.state==="cash-conflict"?"Linked withdrawal corrected · review required":"Unreviewed";
  const details=r.credit?'<small title="'+esc(r.credit.credit.text+" · "+new Date(r.credit.credit.at).toISOString()+" · "+r.credit.note)+'">'+esc(label)+'</small>':'<small>'+esc(label)+'</small>';
  return details+' <button type="button" data-war-review-member="'+member.id+'">Review</button>';
 }
 async function readPayoutFunds(s){
  const sources=["depositFunds","giveFunds"],records=await Promise.all(sources.map(source=>tornFactionDataCache.getNews(s,source)));
  return tornFactionLog.rowsFor("funds",new Map(sources.map((source,i)=>[source,records[i]?.rows??[]]))).map(tornFactionMoneyHistory.transaction);
 }
 async function reviewPayout(id){
  const s=financialScope(),c=chosen(),token=seq,v=mounted(),o=observed(),p=o?.official?payout(o).result?.members.find(x=>x.id===id):null,member=M.adjustmentRecipients(roster()).find(x=>x.id===id);
  if(!s||!c||c.local||!c.end||!v||!member||!Number.isSafeInteger(p?.payout)||p.payout<=0)return;
  const amount=p.payout,model=tornWarPayoutEvidence,ledger=tornFactionLedgerModel;
  const guard=()=>{const live=financialScope(),war=chosen(),o=observed();return !!live&&seq===token&&mounted()===v&&live.owner===s.owner&&live.faction===s.faction&&live.connection===s.connection&&war?.id===c.id&&war.end===c.end&&o?.official&&payout(o).result?.members.find(x=>x.id===id)?.payout===amount;};
  try{
   if(!navigator.locks?.request||!crypto.randomUUID)throw Error("Browser Web Locks and secure random ID required.");
   if(!guard())throw Error("War or payout changed; reopen review.");
   const links=ledger.linkedWithdrawals(localStorage,s),r=model.reviewStatus(localStorage,s,c,id,amount,links);
   const evidence=[r.credit&&"Credit: "+r.credit.credit.text+" · "+r.credit.note,r.cash&&"Cash: "+r.cash.cash.text+" / "+r.cash.debit.text+" · "+r.cash.note].filter(Boolean).join("\n");
   const choice=r.cash?window.prompt(evidence+"\nEnter 1 to correct cash attribution. Cancel to retain.",""):r.credit?window.prompt(evidence+"\nEnter 1 to attribute a linked cash withdrawal, or 2 to correct credit attribution. Cancel to retain.",""):window.prompt("Review war-specific payout for "+member.name+" · "+money(amount)+".\nEnter 1 to attribute an explicit war credit from retained Funds history.","");
   if(choice===null)return;
   let q;
   if(r.cash&&choice.trim()==="1"||r.credit&&!r.cash&&choice.trim()==="2"){
    const target=r.cash??r.credit,note=window.prompt("Reason for correcting the existing attribution:","");
    if(note===null)return;if(!note.trim())throw Error("Enter a correction reason.");
    if(!window.confirm("Correct this attribution only? The original evidence and review remain in history; no funds move."))return;
    q={id:crypto.randomUUID(),kind:"revoke",target:target.id,note,at:Date.now()};
   }else if(choice.trim()==="1"&&!r.cash){
    const cash=!!r.credit,rows=await readPayoutFunds(s);if(!guard())throw Error("War or payout changed; reopen review.");
    const options=model.candidates(localStorage,s,c,member,amount,rows,links,M.adjustmentRecipients(roster())),list=cash?options.withdrawals:options.credits;
    const diagnostic=cash?"":("\nOther credit amounts: "+options.diagnostics.otherAmounts.length+"; already attributed: "+options.diagnostics.alreadyAttributed+"; conflicting IDs: "+options.diagnostics.conflictingIdentities+". These may belong to other wars.");
    if(!list.length)throw Error(cash?"No eligible exact linked withdrawal. Confirm the debit/cash pair in Ledger first. Both source legs must remain available and uncontested.":"No eligible exact explicit war credit in saved Funds history. Open Ledger to collect history; missing logs do not prove nonpayment."+diagnostic);
    if(list.length>20)throw Error("Too many matching observations; attribution is ambiguous.");
    const selection=window.prompt("Select evidence to attribute to this war (not automatic proof):"+diagnostic+"\n"+list.map((x,i)=>(i+1)+". "+(cash?new Date(x.cash.at).toISOString()+" "+x.cash.text+" / "+x.debit.text:new Date(x.at).toISOString()+" "+x.text)).join("\n"),"");
    if(selection===null)return;const index=Number(selection.trim())-1;
    if(!Number.isInteger(index)||index<0||index>=list.length)throw Error("Select a listed observation.");
    const picked=list[index],note=window.prompt("Explain why this observation belongs to this war"+(cash?" and not older player funds":"")+":","");
    if(note===null)return;if(!note.trim())throw Error("Enter an attribution reason.");
    if(!window.confirm("Attribute the selected "+money(amount)+(cash?" cash withdrawal":" explicit balance credit")+" to this war? This is a local human-reviewed association, not a new financial posting."))return;
    q={id:crypto.randomUUID(),kind:cash?"cash":"credit",warId:c.id,end:c.end,memberId:id,member:member.name,amount,at:Date.now(),note,...(cash?{creditId:r.credit.id,linkId:picked.id,cash:picked.cash,debit:picked.debit}:{credit:picked})};
   }else throw Error("Choose a listed review action.");
   await navigator.locks.request("torn-guide:war-earmarks:"+JSON.stringify([s.owner,s.faction]),{mode:"exclusive",ifAvailable:true},async lock=>{
    if(!lock||!guard())throw Error("War, recipient or payout changed; retry.");
    const freshRows=q.kind!=="revoke"?await readPayoutFunds(s):[];if(!guard())throw Error("War or payout changed; retry.");
    model.saveReview(localStorage,s,q,c,member,amount,freshRows,ledger.linkedWithdrawals(localStorage,s),M.adjustmentRecipients(roster()));
   });
   if(guard()){saleNotice="Payout attribution saved locally; no funds moved.";paint();}
  }catch(e){if(guard()){saleNotice=String(e.message??e);paint();}}
 }
 function members(side="players"){
  const v=verification(),o=observed(),p=payout(o),paid=new Map(p.result?.members.map(x=>[x.id,x])??[]),eligible=new Set(M.adjustmentRecipients(roster()).map(x=>x.id));
  const rows=(o?.rows??[]).map(x=>{
   const allocation=p.result?(x.id===null?{payout:0,factionEarned:0}:paid.get(x.id)):null;
   const name=esc(x.name)+" <small>["+esc(x.id??"unverified")+"]</small>";
   if(side==="faction"){
    const e=M.memberEconomics(x,allocation?.factionEarned??null,o.knownArmory,o.price);
    return [name,esc(fmt(e.xanax)),esc(money(e.xanaxValue)),esc(money(e.factionEarned)),esc(money(e.factionProfit))];
   }
   return [name,'<span title="'+esc("Assists: "+(o.knownAttacks?fmt(x.assists):"—"))+'">'+esc(o.knownHits?fmt(x.hits):"—")+'</span>',esc(money(allocation?.payout??null)),o.official?checkMarkup(v.record,x.id,allocation?.payout):"—",payoutShortcut(x,allocation,!!o.official&&!!financialScope()&&eligible.has(x.id),o.official&&eligible.has(x.id)&&allocation?.payout>0?trackingFor(x.id,allocation.payout,v.record):null),payoutReviewMarkup(x,allocation?.payout,!!o.official&&eligible.has(x.id))];
  });
  const note=o?.knownArmory&&!complete("armory")?'<small class="war-status">Observed Xanax usage; history may be incomplete.</small>':"";
  const hitNote=o?.official?'<small class="war-status">Hits and payouts use the official ranked-war report.</small>':p.result?'<small class="war-status">Estimated payouts from observed eligible hits and saved sale value. Final amounts may change; credits remain locked until the official completed-war report.</small>':"";
  return side==="faction"?table(["Member [ID]","Xanax","Cost","Faction earned","Net profit"],rows,"war-member-table war-faction-member-table")+note:table(["Member [ID]","Hits","Payout","Check","Credit","Log evidence"],rows,"war-member-table war-player-member-table")+hitNote+payoutReviewAudit();
 }
 function diagnostics(){
  const o=observed(),c=chosen(),d=draft(),cov=war?M.coverage(war,done):null,p=payout(o).result;
  const discrepancies=o?.official&&complete("attacks")?M.reportDiscrepancies(o.s):[];
  return '<p>'+esc(c?date(c.start)+" → "+(c.end===null?"current":date(c.end)):"No war selected")+'</p><p>'+esc(cov?Object.entries(cov).map(([k,v])=>k+" "+(v.total?100*v.covered/v.total:0).toFixed(1)+"% requested window").join(" · "):"No data window")+' · '+jobs.length+' windows pending · '+cachedPages+' cached reads</p><p>'+esc(o?.evidence?o.evidence.archiveRows+" local armory rows; "+(o.evidence.spans?"date span observed, gaps possible":"incomplete date span"):"No local armory evidence")+'</p><p>'+esc((o?.official&&complete("attacks")?discrepancies.length+" report hit differences":"Hit reconciliation pending")+" · "+(o?.s.issues.length??0)+" review items. Energy estimate: 25 per outgoing war attempt. Chains count completed chains ending in the war window. Historical MV needs timestamped prices.")+'</p>'+(discrepancies.length?table(["Member [ID]","Report hits","Detailed wins","Difference"],discrepancies.map(x=>[esc(x.name+" ["+x.id+"]"),esc(x.report),esc(x.calculated),esc(x.calculated-x.report)]),"war-member-table"):"")+((o?.s.issues??[]).slice(0,20).map(x=>'<p>'+esc(x)+'</p>').join(""))+'<div class="war-inline"><button type="button" data-war-refresh>Refresh history / resume missing data</button><button type="button" data-war-pause>'+(paused?"Resume":"Pause")+' collection</button></div>';
 }
 function accountDirectory(){
  const names=typeof tornFactionLedger!=="undefined"?tornFactionLedger.accountNames?.():null;
  return Array.isArray(names)?names:null;
 }
 const generalAccount=name=>/^(?:general(?: funds)?|xanax)$/i.test(name);
 function reconcileBudgets(d,names){
  if(!names)return [];
  const prior=new Map(d.budgets.map(b=>[b.name.toLowerCase(),b]));
  const saved=new Map(d.savedBudgets.map(b=>[b.name.toLowerCase(),b]));
  d.budgets=names.filter(n=>!generalAccount(n)).map(name=>{
   const k=name.toLowerCase(),old=prior.get(k),s=saved.get(k);
   return old?{...old,name}:{name,mode:s?.mode??"percent",value:s?String(s.mode==="percent"?s.value/100:s.value):"0"};
  });
  return d.budgets;
 }
 function budgetRules(rows){
  let percent=0;
  const rules=rows.map(b=>{
   const raw=String(b.value).trim(),value=b.mode==="percent"&&tornWarSaleStore.validTax(raw)?Math.round(Number(raw)*100):b.mode==="flat"?parseSale(raw):null;
   if(value===null)throw Error("Enter a valid percentage or whole-dollar amount for "+b.name+".");
   if(b.mode==="percent")percent+=value;
   return {name:b.name,mode:b.mode,value};
  });
  if(percent>10000)throw Error("Percent allocations exceed 100%.");
  return rules;
 }
 function allocationData(o=observed(),p=payout(o).result){
  const d=draft(),v=flowData(d,o,p),names=accountDirectory();let alloc=null,error="",rules=null;
  const rows=reconcileBudgets(d,names);
  if(!names)error="Faction accounts unavailable.";
  else try{rules=budgetRules(rows);}catch(e){error=e.message;}
  if(!error&&p&&v.profit!==null){
   try{alloc=M.allocateWithGeneral(p.cut,v.usage,rules.map((b,i)=>({...b,id:String(i+1)})),d.actualXanax);}
   catch(e){error=String(e.message??e);}
  }
  const provisional=!o?.official||!complete("armory")||!d.xanaxBasis;
  return {alloc,error,rules,names,pool:p?v.profit:null,estimate:v.usage,provisional,canSave:!!financialScope()&&!!chosen()&&!!rules&&!error};
 }
 function setAllocations(){
  const d=draft(),a=allocationData();
  if(!a.canSave){d.budgetNotice=a.error||"Select a verified war and valid allocation rules.";return false;}
  const present=new Set(a.rules.map(b=>b.name.toLowerCase())),saved=[...a.rules,...d.savedBudgets.filter(b=>!present.has(b.name.toLowerCase()))];
  if(!persistFinancial({budgets:saved})){d.budgetNotice=saleNotice;return false;}
  d.budgetNotice="Allocation rules saved.";return true;
 }
 // Saved rules can be provisional; local earmarks require an explicit reviewed completed-war quote.
 function localAllocationQuote(a=allocationData(),d=draft(),c=chosen()){
  if(!a.alloc||a.provisional||d.budgetDirty||!d.budgetsAt||!c||c.local||!Number.isSafeInteger(c.end)||c.end<=0||!Number.isSafeInteger(Number(c.id))||Number(c.id)<=0||d.xanaxBasis?.end!==c.end||d.gross===null||d.sale!==fmt(d.gross))return null;
  if(!a.rules?.every(x=>d.savedBudgets.some(b=>b.name.toLowerCase()===x.name.toLowerCase()&&b.mode===x.mode&&b.value===x.value)))return null;
  if(d.savedBudgets.some(b=>b.value>0&&!a.rules.some(x=>x.name.toLowerCase()===b.name.toLowerCase())))return null;
  const rows=a.alloc.allocations.map(x=>({name:x.name,amount:x.amount})).filter(x=>x.amount>0);
  if(!rows.length)return null;
  return {warId:Number(c.id),end:c.end,rulesAt:d.budgetsAt,pool:a.alloc.available,rows};
 }
 function localApplyState(a,d){
  const quote=localAllocationQuote(a,d);
  const state=quote&&typeof tornFactionLedger!=="undefined"?tornFactionLedger.warAllocationStatus?.(quote):null;
  return {quote,state,enabled:state==="new"&&typeof tornFactionLedger.applyWarAllocation==="function"};
 }
 async function applyLocalAllocation(){
  const s=financialScope(),d=draft(),a=allocationData(),q=localAllocationQuote(a,d),token=seq,warId=selected;
  if(!s||!q||typeof tornFactionLedger==="undefined"||typeof tornFactionLedger.applyWarAllocation!=="function")return;
  const same=()=>{
   const live=financialScope();if(!mounted()||seq!==token||selected!==warId||!live||live.owner!==s.owner||live.faction!==s.faction||live.connection!==s.connection)return false;
   if(JSON.stringify(localAllocationQuote())!==JSON.stringify(q))return false;
   // Re-read saved financial inputs before committing the reviewed amounts.
   const saved=tornWarSaleStore.load(localStorage,s,warId,saleAliases.get(warId)??[]);
   return saved?.budgetsAt===q.rulesAt&&saved.gross===d.gross&&(saved.tax??"20")===d.tax&&JSON.stringify(saved.adjustments??[])===JSON.stringify(d.adjustments)&&JSON.stringify(saved.xanaxBasis)===JSON.stringify(d.xanaxBasis);
  };
  try{await tornFactionLedger.applyWarAllocation(s,q,same);if(seq===token&&selected===warId)d.budgetNotice="Applied to local Ledger earmarks; no funds moved.";}
  catch(e){if(seq===token&&selected===warId)d.budgetNotice=String(e.message??e);}
 }
 function localApplyMarkup(a,d){
  if(typeof tornFactionLedger==="undefined"||typeof tornFactionLedger.applyWarAllocation!=="function")return "";
  const {quote,state,enabled}=localApplyState(a,d);
  const label=state==="applied"?"Already applied to local earmarks.":state==="conflict"?"Previously applied amounts differ; do not apply again.":state==="unavailable"?"Local earmark storage unavailable.":quote?"Apply these saved named amounts once, in addition to manual earmarks. No money is moved.":"Save rules and wait for verified completed-war amounts before applying.";
  return '<div data-war-local-apply class="war-inline war-allocation-footer"><small>'+esc(label)+'</small><button type="button" data-war-apply-local '+(enabled?"":"disabled")+'>Apply to local Ledger</button></div>';
 }
 function generalSummary(a,d){
  const x=a.alloc,basis=d.xanaxBasis?.end===chosen()?.end?d.xanaxBasis:null;
  return '<div class="war-inline war-general-cost"><span title="'+esc(basis?"Saved Xanax unit MV "+money(basis.price)+" · "+date(Math.floor(basis.at/1000)):"Estimate will be saved when complete war evidence and fresh item MV are available.")+'">Xanax provision: <strong>'+money(a.estimate)+'</strong></span><span>General Funds credit: <strong>'+money(x?.generalCredit??null)+'</strong></span><span title="After estimated or previously recorded actual Xanax cost; named accounts are unaffected.">General Funds net'+(d.actualXanax===null?" (est.)":"") +': <strong>'+money(x?.generalNet??null)+'</strong></span>'+(x?.variance==null?"":'<span title="Estimated minus actual cost; General Funds only.">Cost variance: <strong>'+money(x.variance)+'</strong></span>')+'</div>';
 }
 function allocationStatus(a,d){
  const state=a.error||d.budgetNotice||(d.budgetDirty?"Unsaved allocation draft":d.budgetsAt?"Saved allocation rules":"");
  const pending=a.provisional?(a.alloc?"Estimated amounts; Xanax history or valuation still pending.":"Amounts pending verified financial inputs and Xanax usage."):"";
  return [state,pending].filter(Boolean).join(" · ");
 }
 function allocationPanel(){
  if(!chosen()||!financialScope())return "";
  const d=draft(),a=allocationData();
  const byName=new Map(d.budgets.map((b,i)=>[b.name.toLowerCase(),i]));
  const rows=[["General",'<span class="war-budget-general" title="Automatically receives unallocated profit after named account allocations.">Auto (remaining)</span>','<span data-war-general-remaining>'+money(a.alloc?.reserve??null)+'</span>'],...(a.names??[]).filter(name=>!generalAccount(name)).map(name=>{
   const i=byName.get(name.toLowerCase()),b=d.budgets[i];
   const toggle=(mode,label)=>'<button type="button" data-war-budget-mode="'+i+':'+mode+'" aria-label="'+esc(name+" "+(mode==="percent"?"percentage":"fixed dollars"))+'" aria-pressed="'+(b.mode===mode)+'">'+label+'</button>';
   return [esc(name),'<div class="war-budget-control"><div class="war-budget-switch">'+toggle("percent","%")+toggle("flat","$")+'</div>'+field('data-war-budget="'+i+':value" aria-label="'+esc(name+" allocation value")+'" inputmode="'+(b.mode==="percent"?"decimal":"numeric")+'"',b.value,"0","text")+'</div>','<span data-war-allocated="'+i+'">'+money(a.alloc?.allocations?.[i]?.amount??null)+'</span>'];
  })];
  const label=allocationStatus(a,d);
  return '<section class="war-flow-allocation"><h3>Faction allocations</h3>'+
   table(["Account","Value","Allocation"],rows,"war-budget-table war-budget-compact")+
   '<div class="war-inline war-allocation-footer"><span data-war-reserve role="status">'+esc(label)+'</span><button type="button" data-war-budget-set title="Save allocation rules for this war; no funds are transferred" '+(!a.canSave?'disabled':'')+'>Set allocations</button></div><div data-war-general-summary>'+generalSummary(a,d)+'</div>'+localApplyMarkup(a,d)+'</section>';
 }
 function paintAllocation(force=false){
  const panel=mounted()?.querySelector("[data-war-allocation]");if(!panel)return;
  if(force||!panel.contains(document.activeElement)){panel.innerHTML=allocationPanel();return;}
  const a=allocationData();
  for(const n of panel.querySelectorAll("[data-war-allocated]"))n.textContent=money(a.alloc?.allocations?.[Number(n.dataset.warAllocated)]?.amount??null);
  const reserve=panel.querySelector("[data-war-reserve]");if(reserve)reserve.textContent=allocationStatus(a,draft());
  const set=panel.querySelector("[data-war-budget-set]");if(set)set.disabled=!a.canSave;
  const remaining=panel.querySelector("[data-war-general-remaining]");if(remaining)remaining.textContent=money(a.alloc?.reserve??null);
  const general=panel.querySelector("[data-war-general-summary]");if(general)general.innerHTML=generalSummary(a,draft());
  const apply=panel.querySelector("[data-war-local-apply]");if(apply){const state=localApplyState(a,draft());const b=apply.querySelector("button");if(b)b.disabled=!state.enabled;}
 }
 function replace(sel,fn){const el=mounted()?.querySelector(sel);if(el)el.innerHTML=fn();}
 function paint(){const v0=mounted(),choices=JSON.stringify(M.adjustmentRecipients(roster()));if(v0&&v0.dataset.warRecipientRoster!==choices&&!v0.querySelector("[data-war-finance]")?.contains(document.activeElement)){v0.dataset.warRecipientRoster=choices;paintFinance();}replace("[data-war-adjusted]",adjustedMarkup);replace("[data-war-faction-values]",()=>branchValues("faction"));replace("[data-war-player-values]",()=>branchValues("players"));replace("[data-war-totals]",metrics);paintAllocation();const auditOpen=!!mounted()?.querySelector("[data-war-payout-audit]")?.open;replace("[data-war-members]",members);if(auditOpen){const audit=mounted()?.querySelector("[data-war-payout-audit]");if(audit)audit.open=true;}replace("[data-war-faction-members]",()=>members("faction"));replace("[data-war-verify-status]",verificationBar);const v=mounted(),detail=v?.querySelector("[data-war-diagnostics]");if(detail&&detailsOpen&&!detail.contains(document.activeElement))detail.innerHTML=diagnostics();const adj=v?.querySelector("[data-war-adj-total]");if(adj)adj.textContent=money(adjTotal());}
 function refreshStatus(){const b=mounted()?.querySelector(".faction-management-refresh[data-war-refresh]");if(b){b.disabled=busy;b.setAttribute("aria-busy",String(busy));}}
 function paintSelect(){replace("[data-war-selector]",selector);refreshStatus();}
 function paintFinance(){replace("[data-war-finance]",financial);}
 function paintDetails(){replace("[data-war-diagnostics]",diagnostics);}
 function render(header=null){if(!sync())return "";seedLocal();restoreSale();return '<section class="panel war-payout" data-war-workspace>'+(header?header("",busy):'<div class="panel-heading"><h2>War Payout</h2></div>')+'<div class="panel-content war-body"><div data-war-selector>'+selector()+'</div><div class="war-payout-columns" aria-label="Payout calculation"><div class="war-payout-left"><div data-war-finance>'+financial()+'</div><section class="war-payout-side war-faction-side"><h3>Faction</h3><div data-war-faction-values>'+branchValues("faction")+'</div><div data-war-allocation>'+allocationPanel()+'</div><details><summary>Member faction contributions</summary><div data-war-faction-members>'+members("faction")+'</div></details></section></div><section class="war-payout-side war-player-side"><h3>Players</h3><div data-war-player-values>'+branchValues("players")+'</div><div data-war-content><div data-war-verify-status>'+verificationBar()+'</div><div data-war-members>'+members()+'</div></div></section></div><div data-war-totals>'+metrics()+'</div><details data-war-details '+(detailsOpen?"open":"")+'><summary>Collection details</summary><div data-war-diagnostics>'+(detailsOpen?diagnostics():"")+'</div></details></div></section>';}
 function readLocal(){
  const snap=sync();if(!snap||!mounted()||document.visibilityState!=="visible")return;
  localNext=Date.now()+10000;
  // Each request receives a synchronous reply from Companion; poll both archives.
  for(const channel of ["main","armory"]){request={playerId:snap.owner,factionId:snap.faction,channel,requestId:"war-local:"+Date.now()+":"+(++requestSeq)};window.dispatchEvent(new CustomEvent("torn-guide-request-faction-log",{detail:request}));}
 }
 window.addEventListener("torn-guide-faction-log-snapshot",e=>{if(!sync()||!request||!mounted())return;let p;try{p=typeof e.detail==="string"?JSON.parse(e.detail):e.detail;}catch{return;}const result=tornFactionLog.validateCompanion(p,request);if(result){if(request.channel==="main"){mainLocal=result;if(!busy){mergeHistory();paintSelect();}}else local=result;paint();}});
 async function task(job,apply,optional=false){
  const snap=sync();if(!snap||busy||!mounted())return;
  const token=seq;busy=true;refreshStatus();next=Date.now()+(fast?4000:10000);
  try{
   let r=null,hit=false;const persist=job.kind!=="stock"&&cacheScope()!==null;
   if(persist&&!(job.kind==="history"&&forceHistory)){
    try{r=await tornFactionDataCache.getWar(snap,job);hit=r!==null;}catch{cacheNotice="Browser archive unavailable; collection is session-only.";}
   }
   if(token!==seq||!sync()||token!==seq||!mounted())return;
   if(!hit)r=await tornGuideApi.warSettlementRead({...job,faction:snap.faction,fast:fast&&job.kind!=="stock"});
   if(token!==seq||!sync()||token!==seq||location.hash!=="#faction-management")return;
   if(job.kind==="history")M.history(r,snap.faction,Date.now()/1000,true);
   else if(job.kind==="report")M.report(r,snap.faction,job.warId);
   else if(job.kind!=="stock")M.page(job,r);
   if(persist&&!hit&&cacheScope()){
    try{await tornFactionDataCache.putWar(snap,job,r);cacheNotice="";}catch{cacheNotice="Browser archive write failed; fetched data retained this session only.";}
   }
   if(token!==seq||!sync()||token!==seq||location.hash!=="#faction-management")return;
   apply(r);if(job.kind==="history")forceHistory=false;if(hit){cachedPages++;next=0;}status="";
  }
  catch(e){if(token===seq){status=String(e.message??e);if(!e.warWait){if(optional){chainFailed=true;jobs=jobs.filter(x=>x.kind!=="chains");}else if(job.kind==="history"){historyFailed=true;forceHistory=false;fast=false;}else{paused=true;fast=false;}}}}
  finally{if(token===seq){busy=false;if(fast&&war&&!jobs.length)fast=false;paintSelect();paint();}}
 }
 // Independent local hydration; no API coordinator, freshness wait, or rate-limit slot.
 async function restoreIndex(){
  const snap=cacheScope();if(!snap||busy||!mounted())return;
  const token=seq;busy=true;refreshStatus();
  try{
   const index=await tornFactionDataCache.getHistory(snap,M);
   if(token!==seq||!cacheScope()||token!==seq||!mounted())return;
   archiveHistory=index.rows;
   // Stale history is still useful for identifying completed wars; only the
   // latest-page freshness controls whether a new network request is needed.
   if(index.fresh&&!forceHistory)apiHistory=index.rows;
   else if(apiHistory===null){const live=tornGuideApi.state?.data?.factionRankedWars;try{apiHistory=live?M.history(live,snap.faction,Date.now()/1000,true):null;}catch{}}
   if(apiHistory===null&&index.rows.length)apiHistory=index.rows; // retain usable IDs before optional refresh
   if(!index.fresh)forceHistory=true;
   mergeHistory();indexLoaded=true;
  }catch(e){if(token===seq){indexLoaded=true;cacheNotice="Browser archive read failed: "+String(e.message??e);}}
  finally{if(token===seq){busy=false;paintSelect();paint();}}
 }
 async function restoreSelected(c){
  const snap=cacheScope();if(!snap||busy||!mounted()||c.local||c.end===null)return;
  const token=seq,id=selected,still=()=>token===seq&&selected===id&&!!cacheScope()&&token===seq&&!!mounted();
  busy=true;refreshStatus();status="Restoring saved war records…";paint();
  try{
   const r=await tornFactionDataCache.getWar(snap,{kind:"report",warId:c.id});
   if(!still())return;
   if(!r){restoredSelection=id;status="No saved report; waiting for API.";return;}
   let restored;try{restored=M.report(r,snap.faction,c.id);}catch{restoredSelection=id;status="Saved report invalid; waiting for API.";return;}
   const roots=M.windows(restored);roots.push(...roots.filter(x=>x.kind==="attacks").map(x=>({...x,kind:"chains"})));
   const result=await tornFactionDataCache.restorePages(roots,j=>tornFactionDataCache.getWar(snap,j),M.page,still);
   if(!result||!still())return;
   war=restored;jobs=result.pending;done=result.done;attacks=result.attacks;news=result.news;chains=result.chains;cachedPages=result.reads+1;
   restoredSelection=id;next=0;status=jobs.length?"Restored "+cachedPages+" cached records · "+jobs.length+" windows remaining.":"Restored complete saved war.";
  }catch(e){if(still()){restoredSelection=id;cacheNotice="Browser archive restore failed: "+String(e.message??e);}}
  finally{if(token===seq){busy=false;paintSelect();paint();}}
 }
 function discover(){return task({kind:"history"},r=>{historyReadAt=Date.now();apiHistory=M.history(r,sync().faction,Date.now()/1000,true);archiveHistory=[...new Map([...archiveHistory.filter(x=>x.end!==null),...apiHistory].map(x=>[x.id,x])).values()];mergeHistory();historyFailed=false;});}
 function queue(){jobs=M.windows(war);jobs.push(...jobs.filter(x=>x.kind==="attacks").map(x=>({...x,kind:"chains"})));}
 function loadWar(c){
  if(c.local)return;
  if(c.end===null){war={warId:c.id,faction:sync().faction,opponent:c.opponent,opponentName:c.opponentName,start:c.start,end:Math.floor(Date.now()/1000),members:[],provisional:true,rewards:null};queue();paint();return;}
  return task({kind:"report",warId:c.id},r=>{war=M.report(r,sync().faction,c.id);queue();});
 }
 function collect(){const job=jobs[0];return task(job,r=>{const page=M.page(job,r);jobs.shift();jobs.unshift(...page.split);if(!page.split.length)done.push(job);if(job.kind==="attacks")attacks.push(...page.rows);else if(job.kind==="armory")news.push(...page.rows);else chains.push(...page.rows);},job.kind==="chains");}
 function wire(view){
  if(view.dataset.warSettlementWired)return;view.dataset.warSettlementWired="1";
  view.addEventListener("toggle",e=>{if(e.target.matches?.("[data-war-details]")){detailsOpen=e.target.open;if(detailsOpen)paintDetails();}},true);
  view.addEventListener("click",async e=>{
   const review=e.target.closest?.("[data-war-review-member]");if(review){review.disabled=true;try{await reviewPayout(Number(review.dataset.warReviewMember));}finally{review.disabled=false;}return;}
   const give=e.target.closest?.("[data-war-give],[data-war-attempt-reset]");
   if(give){
    const s=sync()&&financialScope(),c=chosen(),id=Number(give.dataset.warGive??give.dataset.warAttemptReset);
    const o=mounted()&&s&&c&&!c.local&&c.end?observed():null,allocation=o?.official?payout(o).result?.members.find(x=>x.id===id):null;
    const allowed=!!allocation&&M.adjustmentRecipients(roster()).some(x=>x.id===id);
    if(!allowed){e.preventDefault();return;}
    try{
     const reviewed=payoutReview(id,allocation.payout);if(reviewed.credit||reviewed.state==="unavailable"){e.preventDefault();replace("[data-war-members]",members);return;}
     if(give.hasAttribute("data-war-attempt-reset")){
      e.preventDefault();if(window.confirm("Reset this attempt only if the payout was not made. Check Torn before giving again.")){clearAttempt(sessionStorage,s,c,id);replace("[data-war-members]",members);}return;
     }
     const amount=Number(give.dataset.warGiveAmount);
     if(amount!==allocation.payout||give.getAttribute("href")!==payoutUrl(id,amount)||!rememberAttempt(sessionStorage,s,c,id,amount)){e.preventDefault();replace("[data-war-members]",members);return;}
     // Preserve the anchor's native default navigation; no scripted submit or API call.
     give.textContent="✓";give.classList.add("war-give-attempt");give.title="Give opened; awaiting balance evidence. Not proof of payment.";give.setAttribute("aria-label",give.title);
     const reset=give.closest("td")?.querySelector("[data-war-attempt-reset]");if(reset)reset.hidden=false;
    }catch(err){e.preventDefault();give.title=String(err.message??err);}
    return;
   }
   if(!mounted()||!sync())return;const b=e.target.closest("[data-war-set-sale],[data-war-add],[data-war-remove],[data-war-refresh],[data-war-pause],[data-war-read-stock],[data-war-budget-mode],[data-war-budget-set],[data-war-apply-local],[data-war-fast],[data-war-verify]");if(!b)return;const d=draft();
   if(b.hasAttribute("data-war-verify")){const c=chosen();if(c&&!c.local&&c.end){const v=verification();tornWarPayoutVerification.request(c,v.record?"check":"manual");}return;}
   if(b.hasAttribute("data-war-fast")){fast=!fast;paused=false;historyFailed=false;next=0;if(fast&&chosen()?.local){forceHistory=true;}paintSelect();paint();return;}
   if(b.hasAttribute("data-war-set-sale")){if(setSale())paintFinance();paint();}
   else if(b.hasAttribute("data-war-add")){if(chosen()&&financialScope()){d.adjustments.push({to:"",amount:"0",why:""});persistFinancial({adjustments:d.adjustments});paintFinance();paint();}}
   else if(b.hasAttribute("data-war-remove")){if(chosen()&&financialScope()){d.adjustments.splice(Number(b.dataset.warRemove),1);persistFinancial({adjustments:d.adjustments});paintFinance();paint();}}
   else if(b.hasAttribute("data-war-refresh")&&!busy){forceHistory=true;historyFailed=false;paused=false;next=0;paintSelect();paint();}
   else if(b.hasAttribute("data-war-pause")){paused=!paused;if(!paused)historyFailed=false;next=0;paintDetails();paint();}
   else if(b.hasAttribute("data-war-read-stock")&&!busy){await task({kind:"stock"},r=>{d.stock=String(M.stockSnapshot(r).stock);});paintAllocation(true);paint();}
   else if(b.hasAttribute("data-war-budget-mode")){const [i,mode]=b.dataset.warBudgetMode.split(":");if(d.budgets[i]&&["percent","flat"].includes(mode)&&d.budgets[i].mode!==mode){d.budgets[i].mode=mode;d.budgets[i].value="0";d.budgetDirty=true;d.budgetNotice="";paintAllocation(true);mounted()?.querySelector('[data-war-budget-mode="'+i+':'+mode+'"]')?.focus({preventScroll:true});}}
   else if(b.hasAttribute("data-war-budget-set")){setAllocations();paintAllocation(true);paint();}
   else if(b.hasAttribute("data-war-apply-local")&&!b.disabled){b.disabled=true;await applyLocalAllocation();if(mounted()){paintAllocation(true);paint();}}
  });
  view.addEventListener("change",e=>{if(!mounted()||!sync())return;const t=e.target;if(t.hasAttribute("data-war-history-select")&&!busy){selected=t.value;selectionRestored=true;fast=false;clearData();saleNotice="";restoreSale();rememberWar();paintFinance();paintSelect();paint();}else if(t.dataset.warAdjust){const [i,k]=t.dataset.warAdjust.split(":");if(k==="to"&&draft().adjustments[i]){draft().adjustments[i].to=t.value;persistFinancial({adjustments:draft().adjustments});paint();}}else if(t.dataset.warBudget){paintAllocation(true);paint();}});
  view.addEventListener("input",e=>{
   if(!mounted()||!sync())return;const t=e.target,d=draft();
   if(t.hasAttribute("data-war-sale")){const formatted=formatSale(t.value,t.selectionStart??t.value.length);if(formatted.value!==t.value){t.value=formatted.value;t.setSelectionRange(formatted.caret,formatted.caret);}d.sale=t.value;saleNotice="";return;}
   if(t.hasAttribute("data-war-tax")){d.tax=t.value;if(tornWarSaleStore.validTax(d.tax))persistFinancial({tax:d.tax});else saleNotice="Invalid tax rate; last valid value retained.";}
   else if(t.hasAttribute("data-war-stock"))d.stock=t.value;
   else if(t.hasAttribute("data-war-price"))d.price=t.value;
   else for(const [attr,k] of [["warAdjust","adjustments"],["warBudget","budgets"]])if(t.dataset[attr]){const [i,key]=t.dataset[attr].split(":");if(d[k][i]){d[k][i][key]=t.value;if(k==="adjustments")persistFinancial({adjustments:d.adjustments});else{d.budgetDirty=true;d.budgetNotice="";}}}
   paint();
  });
  view.addEventListener("focusout",e=>{if(e.target.matches?.("[data-war-stock],[data-war-price],[data-war-budget]")){const v=mounted();if(v)paint();}});
 }
 function tick(){
  if(!sync()||!mounted()||document.visibilityState!=="visible"){if(fast){fast=false;next=0;}return;}
  if(typeof tornWarPayoutVerification!=="undefined")tornWarPayoutVerification.observe(chosen());
  if(Date.now()>=localNext)readLocal();
  // Restore financial inputs before roster checks, cache hydration or API backoff.
  if(financialScope()&&chosen()){
   const switched=restoreWarSelection(),restored=restoreSale(),v=mounted(),finance=v?.querySelector("[data-war-finance]");
   const captured=captureMarket(),basisCaptured=captureXanaxBasis();
   if(switched||restored||captured||basisCaptured||finance&&!finance.querySelector("[data-war-sale]")){paintFinance();if(switched)paintSelect();paint();}
  }
  if(!cacheScope()||busy)return;
  if(!indexLoaded){void restoreIndex();return;}
  const c=chosen();
  if(c&&!c.local&&c.end!==null&&restoredSelection!==selected&&!war){void restoreSelected(c);return;}
  if(paused||Date.now()<next)return;
  if(c?.end===null&&!c.local&&!historyFailed&&Date.now()-historyReadAt>=300000){historyReadAt=Date.now();forceHistory=true;void discover();return;}
  if(!c||c.local||c.end===null){
   if((apiHistory===null||forceHistory)&&!historyFailed){void discover();return;}
  }
  if(c&&!c.local){if(!war){void loadWar(c);return;}if(jobs.length){void collect();return;}}
  if((apiHistory===null||forceHistory)&&!historyFailed){void discover();return;}
  if(fast){fast=false;paintSelect();}
 }
 window.addEventListener("torn-guide-payout-verification",()=>{if(mounted())paint();});
 window.addEventListener("storage",e=>{const s=financialScope();if(s&&mounted()&&(e.key===null||e.key==="torn-guide:war-payout-reviews:v1:"+JSON.stringify([s.owner,s.faction])||e.key==="torn-guide:war-earmarks:v1:"+JSON.stringify([s.owner,s.faction])))paint();});
 return {render,wire,sync,tick,formatSale,parseSale,payoutUrl,payoutShortcut,payoutAttempt,rememberAttempt,clearAttempt,saleBreakdown,flowData,payoutFlow};
})();
