"use strict";
// Review-only workspace; no ledger balance or payment writes.
const tornWarSettlementUi=(()=>{
 const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=x=>"$"+Number(x).toLocaleString("en-US",{maximumFractionDigits:2});
 let key=null,localArmory=null,localRequested=null,localNext=0,localSeq=0,historyRows=null,historyNext=0,historyPaused=false,historyStatus="Waiting for history discovery",warIdInput="",war=null,summary=null,jobs=[],completed=[],attacks=[],news=[],busy=false,auto=false,next=0,stockInfo=null,error="",progress="",draft={gross:"",tax:"20",stock:"",price:"",adjustments:[],budgets:[]},seq=0;
 function sync(){
  const snap=tornGuideApi.factionAccess().snapshot,k=snap?JSON.stringify([snap.owner,snap.faction,snap.connection]):null;
  if(key!==k){key=k;seq++;localArmory=localRequested=null;localNext=0;historyRows=null;historyNext=0;historyPaused=false;historyStatus="Waiting for history discovery";warIdInput="";war=summary=null;jobs=[];completed=[];attacks=[];news=[];busy=false;auto=false;next=0;stockInfo=null;error=progress="";draft={gross:"",tax:"20",stock:"",price:"",adjustments:[],budgets:["Events","Medical","Armory","Misc"].map(name=>({name,mode:"percent",value:"0"}))};}
  return snap;
 }
 const field=(name,value,placeholder="")=>'<input data-war-field="'+name+'" type="number" min="0" step="any" value="'+esc(value)+'" placeholder="'+esc(placeholder)+'">';
 const table=(headers,rows)=>'<div class="faction-table-scroll"><table class="faction-table"><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
 function coverageText(){if(!war)return "";const c=tornWarSettlement.coverage(war,completed);return ["attacks","armory"].map(k=>k+": "+(100*c[k].covered/c[k].total).toFixed(1)+"% of requested time window").join(" · ");}
 function preview(){
  if(!summary)return '<p class="fine-print">Import a completed war and collect its detailed records first.</p>';
  try{
   if(["gross","tax","stock","price"].some(k=>draft[k]===""))throw Error("Enter gross sales, tax, current Xanax stock and replacement unit price.");
   const result=tornWarSettlement.calculate({gross:Number(draft.gross),taxBps:Math.round(Number(draft.tax)*100),stock:Number(draft.stock),unitPrice:Number(draft.price),members:summary.members,adjustments:draft.adjustments.map(a=>({...a,amount:Number(a.amount)})),budgets:draft.budgets.map((b,i)=>({id:String(i+1),name:b.name,mode:b.mode,value:b.mode==="percent"?Math.round(Number(b.value)*100):Number(b.value)}))});
   return '<div class="faction-summary">'+[["Net after adjustments",money(result.net)],["Player pool",money(result.pool)],["Faction cut",money(result.cut)],["Per hit",money(result.perHit)],["Restock "+result.needed+" Xanax",money(result.restock)],["Faction remainder",money(result.reserve)]].map(([l,v])=>'<div><small>'+esc(l)+'</small><strong>'+esc(v)+'</strong></div>').join("")+'</div>'+table(["Account","Allocation"],result.allocations.map(x=>[esc(x.name),esc(money(x.amount))]))+table(["Member","War hits","Respect","Faction Xanax","Hit payout"],result.members.map(x=>[esc(x.name),esc(x.hits),esc(x.respect.toFixed(2)),esc(x.xanax),esc(money(x.payout))]))+'<p class="fine-print">Draft only. Gross = pretax adjustments + member hit payouts + Xanax reserve + faction allocations + unallocated reserve. Review unresolved evidence before paying.</p>';
  }catch(e){return '<p class="fine-print" role="status">'+esc(e.message)+'</p>';}
 }
 function content(){
  const report=war?'<p><strong>War #'+war.warId+' vs '+esc(war.opponentName)+'</strong> · '+esc(new Date(war.start*1000).toISOString())+' to '+esc(new Date(war.end*1000).toISOString())+'</p>':'';
  const differences=summary?tornWarSettlement.reportDiscrepancies(summary):[];
  const data=summary?'<p>Faction Xanax used: <strong>'+summary.totalXanax+'</strong> · Unassigned: '+summary.unassignedXanax+' · '+summary.issues.length+' review items · '+differences.length+' report hit differences</p>'+table(["Member","Report attacks","Non-loss hits","Losses","Respect gained","Faction Xanax"],summary.members.map(x=>[esc(x.name),esc(x.reportedHits??"—"),esc(x.hits),esc(x.losses),esc(x.respect.toFixed(2)),esc(x.xanax)]))+(summary.issues.length?'<details><summary>Review unresolved evidence</summary>'+summary.issues.slice(0,100).map(x=>'<p>'+esc(x)+'</p>').join("")+'</details>':''):'';
  const adjustments=draft.adjustments.map((a,i)=>['<input data-war-adjust="'+i+':to" value="'+esc(a.to)+'" placeholder="Recipient">','<input data-war-adjust="'+i+':amount" type="number" min="0" value="'+esc(a.amount)+'">','<input data-war-adjust="'+i+':why" value="'+esc(a.why)+'" placeholder="Reason">','<button type="button" data-war-remove="adjustments:'+i+'">Remove</button>']);
  const budgets=draft.budgets.map((b,i)=>['<input data-war-budget="'+i+':name" value="'+esc(b.name)+'">','<select data-war-budget="'+i+':mode"><option value="percent" '+(b.mode==="percent"?"selected":"")+'>%</option><option value="flat" '+(b.mode==="flat"?"selected":"")+'>$</option></select>','<input data-war-budget="'+i+':value" type="number" min="0" step="any" value="'+esc(b.value)+'">','<button type="button" data-war-remove="budgets:'+i+'">Remove</button>']);
  return report+'<p role="status">'+esc(error||progress)+'</p><p class="fine-print">'+esc(coverageText())+'</p>'+(differences.length?'<details><summary>Report / calculated hit discrepancies ('+differences.length+')</summary>'+table(["Member","Report hits","Calculated hits"],differences.map(x=>[esc(x.name),esc(x.report),esc(x.calculated)]))+'<p>Report and payout outcome definitions may differ; reconcile before paying.</p></details>':'')+data+'<h3>Cache proceeds and pretax adjustments</h3><div class="faction-filters"><label>Gross realized cache sales'+field("gross",draft.gross)+'</label><label>Faction tax %'+field("tax",draft.tax)+'</label><label>Current faction Xanax stock'+field("stock",draft.stock)+'</label><label>Replacement price per Xanax'+field("price",draft.price)+'</label></div>'+table(["To whom","Amount ($)","Why",""],adjustments)+'<button type="button" data-war-add="adjustments">Add adjustment</button><p><button type="button" data-war-stock>Read current Xanax stock</button> <small>'+esc(stockInfo?("API snapshot "+new Date(stockInfo.at*1000).toISOString()+" · "+stockInfo.stock+" Xanax; editable"):"Stock entered manually until a verified snapshot is read.")+'</small></p><h3>Faction allocation after restocking to 250</h3><p class="fine-print">Percentages use the post-restock remainder; flat amounts use Torn dollars. Unassigned balance remains reserve.</p>'+table(["Account","Mode","Value",""],budgets)+'<button type="button" data-war-add="budgets">Add account</button><div data-war-preview>'+preview()+'</div>';
 }
 function localContent(){
  const chosen=war&&String(war.warId)===warIdInput?war:(historyRows??[]).find(x=>String(x.id)===warIdInput);
  if(!chosen)return '<p class="fine-print">Select a completed war to inspect local armory history.</p>';
  if(!localArmory)return '<p class="fine-print">Awaiting Companion armory archive. Requires Companion 2.9.6 or newer.</p>';
  if(localArmory.capturedAt===null)return '<p class="fine-print">No local Armory archive found for this player/faction.</p>';
  const a=tornWarSettlement.localXanax(chosen,localArmory),date=t=>t===null?"None":new Date(t).toISOString().replace("T"," ").slice(0,19)+" TCT";
  return '<p><strong>Observed faction Xanax: '+a.total+'</strong> · preparation '+a.prep+' · during war '+a.active+'</p><p class="fine-print">Window '+esc(date(a.from))+' to '+esc(date(a.to))+' · '+a.windowRows+' armory records in window / '+a.archiveRows+' local records. Oldest '+esc(date(a.oldest))+' · newest '+esc(date(a.newest))+(a.atCap?' · local archive cap reached':'')+'. '+(a.spans?'Archive spans requested dates; gaps are still possible.':'Archive does not span both requested boundaries.')+' Observed only; not verified complete and not added to API totals.</p>'+table(["Observed member name","Prep","War","Total Xanax"],a.byName.map(x=>[esc(x.name),esc(x.prep),esc(x.active),esc(x.total)]))+(a.unresolved.length?'<details><summary>'+a.unresolved.length+' ambiguous Xanax records</summary>'+a.unresolved.slice(0,100).map(x=>'<p>'+esc(x)+'</p>').join("")+'</details>':'');
 }
 function paintLocal(){
  const node=document.querySelector("[data-war-local-summary]");if(node&&location.hash==="#faction-management")node.innerHTML=localContent();
 }
 function readLocal(){
  const snap=sync();
  if(!snap||location.hash!=="#faction-management"||document.visibilityState!=="visible"||!document.querySelector("[data-war-workspace]"))return;
  localNext=Date.now()+10000;localRequested={playerId:snap.owner,factionId:snap.faction,channel:"armory",requestId:"war-local:"+Date.now()+":"+(++localSeq)};
  window.dispatchEvent(new CustomEvent("torn-guide-request-faction-log",{detail:localRequested}));
 }
 window.addEventListener("torn-guide-faction-log-snapshot",e=>{
  const snap=sync();if(!snap||!localRequested||location.hash!=="#faction-management"||!document.querySelector("[data-war-workspace]"))return;
  let p;try{p=typeof e.detail==="string"?JSON.parse(e.detail):e.detail;}catch{return;}
  const data=tornFactionLog.validateCompanion(p,localRequested);if(!data)return;
  localArmory=data;paintLocal();
 });
 function historyContent(){
  const options=(historyRows??[]).map(x=>'<option value="'+x.id+'" '+(String(x.id)===warIdInput?"selected":"")+'>'+esc(new Date(x.end*1000).toISOString().slice(0,10)+" · "+x.opponentName+" · "+x.result+" · #"+x.id)+'</option>').join("");
  const found=(historyRows??[]).some(x=>String(x.id)===warIdInput);
  return '<div class="faction-filters"><label>Completed ranked wars<select data-war-history-select '+(busy||!options?"disabled":"")+'><option value="" '+(!found?"selected":"")+'>Select completed war</option>'+options+'</select></label><button type="button" data-war-history-refresh '+(busy?"disabled":"")+'>Refresh war history</button></div><p class="fine-print" role="status">'+esc(historyStatus)+'</p>';
 }
 function paintHistory(){
  const view=document.querySelector("[data-war-workspace]");
  if(!view||location.hash!=="#faction-management")return;
  const target=view.querySelector("[data-war-history]");if(target)target.innerHTML=historyContent();
  const input=view.querySelector("[data-war-id]");if(input&&input.value!==warIdInput&&document.activeElement!==input)input.value=warIdInput;
 }
 async function discover(){
  const snap=sync();if(!snap||busy||location.hash!=="#faction-management")return;
  const token=seq;busy=true;historyNext=Date.now()+10000;historyStatus="Reading recent ranked wars…";paintHistory();
  try{
   const r=await tornGuideApi.warSettlementRead({kind:"history",faction:snap.faction});
   if(token!==seq||!sync()||token!==seq||location.hash!=="#faction-management")return;
   historyRows=tornWarSettlement.history(r,snap.faction);
   if(!warIdInput&&!war&&historyRows.length)warIdInput=String(historyRows[0].id);paintLocal();
   historyStatus=historyRows.length?historyRows.length+" completed wars found in latest history page. Select one and import its detailed report.":"No completed wars in latest history page.";
  }catch(e){if(token===seq){historyStatus=String(e.message??e);if(!e.warWait)historyPaused=true;}}
  finally{if(token===seq){busy=false;paintHistory();const view=document.querySelector("[data-war-workspace]");if(view)repaint(view);}}
 }
 function render(){
  if(!sync())return "";
  return '<section class="panel" data-war-workspace><div class="panel-heading"><h2>War settlement draft</h2></div><div class="panel-content"><p class="fine-print">Completed ranked war ID from its Torn report. Explicit read-only API import; detailed collection uses one shared idle slot at a time. No payouts are sent.</p><div data-war-history>'+historyContent()+'</div><div class="faction-filters"><label>Ranked war ID<input data-war-id type="number" min="1" value="'+esc(warIdInput)+'"></label><button type="button" data-war-import '+(busy?"disabled":"")+'>Import war report</button><button type="button" data-war-collect '+(!war||busy||!jobs.length?"disabled":"")+'>Collect next data page</button><button type="button" data-war-auto '+(!war||!jobs.length?"disabled":"")+'>'+(auto?"Pause auto collection":"Start auto collection")+'</button></div><section><h3>Companion armory evidence</h3><div data-war-local-summary>'+localContent()+'</div><button type="button" data-war-local-refresh>Refresh local armory archive</button></section><div data-war-content>'+content()+'</div></div></section>';
 }
 function repaint(view){const live=document.querySelector("[data-war-workspace]");if(!live||location.hash!=="#faction-management")return;view=live;const el=view.querySelector("[data-war-content]");if(el)el.innerHTML=content();const c=view.querySelector("[data-war-collect]"),i=view.querySelector("[data-war-import]");if(c)c.disabled=!war||busy||!jobs.length;if(i)i.disabled=busy;const a=view.querySelector("[data-war-auto]");if(a){a.disabled=!war||!jobs.length;a.textContent=auto?"Pause auto collection":"Start auto collection";}}
 async function collect(view){
  if(busy||!jobs.length||!sync()||!war)return;
  const token=seq,job=jobs[0];busy=true;next=Date.now()+10000;error="";progress="Collecting "+job.kind+" · "+jobs.length+" windows pending";repaint(view);
  try{
   const result=await tornGuideApi.warSettlementRead({kind:job.kind,from:job.from,to:job.to,faction:war.faction});
   if(token!==seq||!sync()||token!==seq||location.hash!=="#faction-management")return;
   const p=tornWarSettlement.page(job,result);jobs.shift();jobs.unshift(...p.split);
   if(!p.split.length)completed.push(job);
   if(job.kind==="attacks")attacks.push(...p.rows);else news.push(...p.rows);
   if(jobs.length){progress=jobs.length+" windows pending · "+attacks.length+" attacks · "+news.length+" armory rows";}
   else{auto=false;summary=tornWarSettlement.summarize(war,attacks,news,sync()?.rows??[]);progress="All requested windows collected · review outcomes and coverage before paying.";}
  }catch(e){if(token===seq){error=String(e.message??e);if(!e.warWait)auto=false;}}
  finally{if(token===seq){busy=false;repaint(view);}}
 }
 function wire(view){
  if(view.dataset.warSettlementWired)return;view.dataset.warSettlementWired="1";
  view.addEventListener("click",async e=>{
   if(location.hash!=="#faction-management"||!sync())return;
   const b=e.target.closest("[data-war-import],[data-war-collect],[data-war-auto],[data-war-stock],[data-war-add],[data-war-remove],[data-war-history-refresh],[data-war-local-refresh]");if(!b||b.disabled)return;
   if(b.hasAttribute("data-war-local-refresh")){readLocal();return;}
   if(b.hasAttribute("data-war-history-refresh")){if(!busy){historyRows=null;historyPaused=false;historyNext=0;await discover();}return;}
   if(b.hasAttribute("data-war-import")){if(busy)return;
    warIdInput=view.querySelector("[data-war-id]").value;const id=Number(warIdInput);if(!Number.isSafeInteger(id)||id<=0){error="Enter a valid ranked war ID.";repaint(view);return;}
    const token=++seq,snap=sync();busy=true;auto=false;war=summary=null;jobs=[];completed=[];attacks=[];news=[];stockInfo=null;error="";progress="Reading report…";repaint(view);
    try{const r=await tornGuideApi.warSettlementRead({kind:"report",warId:id,faction:snap.faction});if(token!==seq||!sync()||token!==seq||location.hash!=="#faction-management")return;war=tornWarSettlement.report(r,snap.faction,id);jobs=tornWarSettlement.windows(war);paintLocal();draft={gross:"",tax:draft.tax,stock:"",price:"",adjustments:[],budgets:draft.budgets};auto=true;next=Date.now()+10000;progress="Report imported. Automatic detail collection enabled.";}
    catch(e){if(token===seq)error=String(e.message??e);}
    finally{if(token===seq){busy=false;repaint(view);}}
   }else if(b.hasAttribute("data-war-collect"))await collect(view);
   else if(b.hasAttribute("data-war-auto")){auto=!auto;next=0;error="";repaint(view);}
   else if(b.hasAttribute("data-war-stock")&&!busy){
    const token=seq,snap=sync();busy=true;error="";repaint(view);
    try{const r=await tornGuideApi.warSettlementRead({kind:"stock",faction:snap.faction});if(token!==seq||!sync()||token!==seq||location.hash!=="#faction-management")return;stockInfo=tornWarSettlement.stockSnapshot(r);draft.stock=String(stockInfo.stock);}
    catch(e){if(token===seq)error=String(e.message??e);}finally{if(token===seq){busy=false;repaint(view);}}
   }
   else if(b.dataset.warAdd){const k=b.dataset.warAdd;if(k==="adjustments")draft.adjustments.push({to:"",amount:"0",why:""});if(k==="budgets")draft.budgets.push({name:"",mode:"percent",value:"0"});repaint(view);}
   else if(b.dataset.warRemove){const [k,i]=b.dataset.warRemove.split(":");if(["adjustments","budgets"].includes(k))draft[k].splice(Number(i),1);repaint(view);}
  });
  view.addEventListener("input",e=>{
   if(location.hash!=="#faction-management"||!sync())return;
   const t=e.target;if(t.hasAttribute("data-war-history-select")){if(t.value){warIdInput=t.value;const input=view.querySelector("[data-war-id]");if(input)input.value=warIdInput;}paintLocal();return;}if(t.hasAttribute("data-war-id")){warIdInput=t.value;paintLocal();return;}if(t.dataset.warField){draft[t.dataset.warField]=t.value;if(t.dataset.warField==="stock")stockInfo=null;}
   else for(const [attr,k] of [["warAdjust","adjustments"],["warBudget","budgets"]])if(t.dataset[attr]){const [i,field]=t.dataset[attr].split(":");if(draft[k][i])draft[k][i][field]=t.value;}
   const p=view.querySelector("[data-war-preview]");if(p)p.innerHTML=preview();
  });
 }
 function tick(){
  sync();
  if(location.hash!=="#faction-management"||document.visibilityState!=="visible")return;
  const content=document.querySelector("[data-war-content]"),view=content?.closest("[data-war-workspace]");
  if(!view)return;
  if(Date.now()>=localNext)readLocal();
  if(busy)return;
  if(auto&&jobs.length){if(Date.now()>=next)void collect(view);return;}
  if(historyRows===null&&!historyPaused&&Date.now()>=historyNext)void discover();
 }
 return {render,wire,sync,tick};
})();
