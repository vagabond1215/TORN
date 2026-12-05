"use strict";
const tornMoneyGuide=(()=>{
 const tabs=[["overview","Overview"],["banking","Banking"],["investments","Investments"],["cashflow","Cash Flow Plan"],["history","History"]];
 const M=tornMoneyModel,esc=tornWorkspace.esc,panel=tornWorkspace.panel;
 const defaults={income:0,training:0,war:0,other:0,reserve:0};
 let prefs=null,owner=null,notice="",page=0;
 const P=()=>prefs??=tornWorkspace.preference("money",tabs,{tab:"overview",budget:defaults});
 const currentTab=()=>P().get().tab;
 const fmt=x=>typeof x==="number"&&Number.isFinite(x)?x.toLocaleString("en-US",{maximumFractionDigits:2}):"—";
 const cash=x=>typeof x==="number"&&Number.isFinite(x)?(x<0?"-$":"$")+fmt(Math.abs(x)):"—";
 const time=x=>Number.isFinite(x)&&x>0?new Date(x).toISOString().slice(0,16).replace("T"," ")+" TCT":"Not observed";
 const data=()=>tornGuideApi.isConnected()?tornGuideApi.state.data:{};
 const balances=()=>M.balances(data().money);
 const source=k=>!tornGuideApi.isConnected()?'<p class="fine-print">Connect Torn API for observed balances.</p>':'<p class="fine-print">Observed '+esc(time(tornGuideApi.state.fetchedAt?.[k]))+(tornGuideApi.state.cachedSources?.[k]?" · Cached":"")+(tornGuideApi.state.errors?.[k]?" · Refresh failed; last observation retained.":"")+'</p>';
 const metrics=items=>'<div class="workspace-metrics">'+items.map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join("")+'</div>';
 const table=(cols,rows)=>'<div class="workspace-table-wrap"><table class="crime-table workspace-table"><thead><tr>'+cols.map(x=>'<th scope="col">'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((x,i)=>'<td data-label="'+esc(cols[i])+'">'+esc(x)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
 function overview(){
  const b=balances(),n=M.networth(data().networth);
  return panel("Personal balances",metrics([["Wallet",cash(b.wallet)],["City bank principal",cash(b.city)],["Cayman bank",cash(b.cayman)],["Vault",cash(b.vault)],["Points",fmt(b.points)],["Reported net worth",cash(n)]])+source("money")+source("networth")+'<p class="fine-print">Locked deposits and wallet are separate. Net worth is the server-reported value, not a sum of these tiles.</p>')+
   (tornGuideApi.isConnected()?networthPanel():panel("Net worth","<p>Connect an account to see the existing net-worth breakdown.</p>"))+
   panel("Financial planning",'<p><button type="button" data-workspace-route="money" data-workspace-tab="cashflow">Open weekly cash flow plan</button> <a href="#stocks">Stock Market</a> · <a href="#log">Activity Log</a></p>');
 }
 function banking(){
  const b=balances(),now=Date.now();
  const state=b.bankActive===null?"Not observed":b.bankActive===false?"No active investment":b.until===null?"Investment observed":b.until<=now?"Maturity time reached":"Investment in progress";
  return panel("City bank",metrics([["Status",state],["Principal",cash(b.city)],["Reported profit",cash(b.profit)],["Maturity",b.until?time(b.until):"—"]])+(b.bankActive&&b.until>now?'<p>Time remaining: <strong data-money-deadline="'+b.until+'">'+esc(tornTctClock.formatDuration((b.until-now)/1000))+'</strong></p>':"")+source("money")+'<p class="fine-print">Reported profit is not cash already received. Maturity is not confirmation of collection. Current offered rates must be checked at the bank.</p><p><a href="https://www.torn.com/bank.php" target="_blank" rel="noopener noreferrer">Open Torn bank</a></p>')+
   panel("Other cash locations",metrics([["Cayman bank",cash(b.cayman)],["Vault",cash(b.vault)],["Wallet",cash(b.wallet)]])+'<p class="fine-print">No automatic transfers or deposits.</p>');
 }
 function investments(){
  const raw=data().stocks?.stocks,cat=data().stockCatalog?.stocks,known=Array.isArray(raw)&&Array.isArray(cat);
  const rows=known?stockRows().filter(x=>x.shares>0):[];
  const covered=known&&raw.every(x=>cat.some(c=>Number(c.id)===Number(x.id))&&x.shares!=null&&Number.isFinite(Number(x.shares)))&&rows.length===raw.filter(x=>Number(x.shares)>0).length;
  const sum=k=>covered&&rows.every(x=>typeof x[k]==="number"&&Number.isFinite(x[k]))?rows.reduce((n,x)=>n+x[k],0):null;
  return panel("Stock portfolio",metrics([["Observed holdings",known?fmt(raw.length):"—"],["Market value",cash(sum("value"))],["Unrealized gain / loss",cash(sum("profit"))],["Active benefit holdings",known?fmt(rows.filter(x=>x.active).length):"—"]])+source("stocks")+source("stockCatalog")+
  (known?(rows.length?table(["Stock","Shares","Market value","Unrealized gain / loss","Benefit"],rows.map(x=>[x.ticker+" · "+x.name,fmt(x.shares),cash(x.value),cash(x.profit),x.active?(x.ready?"Ready":x.passive?"Passive":"Active"):"Not unlocked"])):raw.length?"<p>Holdings reported; details incomplete.</p>":"<p>No holdings reported.</p>"):"<p>Stock observations are not loaded.</p>")+
  '<p class="fine-print">Market values fluctuate; unrealized change is not received income. Incomplete holdings or cost basis prevents full portfolio totals.</p><p><a href="#stocks">Open full Stock Market and benefit analysis</a></p>');
 }
 const budget=()=>{const b=P().get().budget;return Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,Number.isSafeInteger(b?.[k])&&b[k]>=0?b[k]:v]));};
 function cashflow(){
  const b=budget(),p=M.plan(balances().wallet,b),labels={income:"Expected weekly income",training:"Training and consumables",war:"War / faction expenses",other:"Other expenses",reserve:"Minimum wallet reserve"};
  return panel("Weekly cash flow plan",'<p class="fine-print">Manual estimates, separate from actual activity. Enter expected cash receipts and expenses; bank and stock balances are not treated as spendable.</p><form data-money-budget class="money-budget"><div class="money-budget-inputs">'+Object.entries(labels).map(([k,v])=>'<label>'+esc(v)+' ($)<input type="number" name="'+k+'" min="0" max="9007199254740991" step="1" required value="'+b[k]+'"></label>').join("")+'</div><div class="attack-actions"><button type="submit">Save plan</button></div></form>'+metrics([["Weekly expenses",cash(p.expenses)],["Planned net cash flow",cash(p.net)],["Projected wallet",cash(p.after)],["Above reserve",cash(p.available)],["Reserve shortfall",cash(p.shortfall)]])+'<p class="fine-print">Projection starts from the observed wallet. Reserve shortfall is not debt. No transactions are posted.</p>');
 }
 function history(){
  const v=tornGuideApi.isConnected()?tornGuideApi.moneyHistoryView?.():null,rows=v?.rows??[],pages=Math.max(1,Math.ceil(rows.length/30));
  page=Math.max(0,Math.min(page,pages-1));
  const value=(r,k)=>r.values?.[k]?.value??null,change=M.change(rows,"networth"),wallet=M.change(rows,"wallet");
  const cell=(r,k,format=cash)=>r.values?.[k]?format(value(r,k))+" · "+time(r.values[k].at).slice(11,16):"—";
  return panel("Retained daily balance observations",metrics([["Observed days",v?.loaded?fmt(rows.length):"—"],["Wallet change",cash(wallet?.delta)],["Net-worth change",cash(change?.delta)]])+
  '<p class="fine-print">'+(!v?.verified?"Verified account connection required to read the private archive.":!v.loaded?"Restoring saved observations.":v.error?"Browser storage unavailable; latest values may be session-only.":"IndexedDB · newest known observation per field per TCT day.")+'</p>'+
  (rows.length?table(["Day (TCT)","Wallet / time","City bank / time","Cayman / time","Vault / time","Points / time","Net worth / time"],rows.slice(page*30,(page+1)*30).map(r=>[r.day,cell(r,"wallet"),cell(r,"city"),cell(r,"cayman"),cell(r,"vault"),cell(r,"points",fmt),cell(r,"networth")])):"<p>No retained observations yet.</p>")+
  '<div class="attack-actions"><button type="button" data-money-page="-1" '+(page===0?"disabled":"")+'>Previous</button><span>Page '+(page+1)+' / '+pages+'</span><button type="button" data-money-page="1" '+(page>=pages-1?"disabled":"")+'>Next</button></div><p class="fine-print">Observation gaps remain gaps. Changes between balances include transfers, spending, and asset valuation; they do not establish income or profit. History begins when verified observations are saved.</p><p><a href="#log">Inspect observed activity in Log</a></p>');
 }
 function render(){
  const id=tornGuideApi.state.identity?.id??"guest";if(id!==owner){owner=id;notice="";page=0;}
  const tab=currentTab(),connected=tornGuideApi.isConnected();
  const head='<div class="activity-workspace">'+tornWorkspace.navigation("money","Money",tabs,tab,connected&&!tornGuideApi.state.loading)+'<div class="activity-workspace-content">'+(notice?'<p class="fine-print" role="status">'+esc(notice)+'</p>':"");
  return head+({overview,banking,investments,cashflow,history}[tab])()+'</div></div>';
 }
 function wire(view){
  if(view.dataset.moneyBound)return;view.dataset.moneyBound="1";
  const draw=()=>{if(location.hash==="#money")view.innerHTML=render()+tornToolsGuide.contextLinks("money");};
  const load=force=>{if(tornGuideApi.isConnected())void tornGuideApi.loadPage("money",force).catch(()=>{}).finally(draw);};
  view.addEventListener("click",e=>{if(location.hash!=="#money")return;const b=e.target.closest('[data-workspace-route="money"],[data-workspace-refresh="money"],[data-money-page]');if(!b||b.disabled)return;
   if(b.dataset.workspaceTab&&tabs.some(x=>x[0]===b.dataset.workspaceTab)){P().patch({tab:b.dataset.workspaceTab});notice="";page=0;draw();view.querySelector('[data-workspace-route="money"][data-workspace-tab="'+currentTab()+'"]')?.focus({preventScroll:true});load(false);}
   else if(b.hasAttribute("data-workspace-refresh")){b.disabled=true;load(true);}
   else if(b.dataset.moneyPage){page+=Number(b.dataset.moneyPage);draw();}
  });
  view.addEventListener("submit",e=>{if(location.hash!=="#money"||!e.target.matches("[data-money-budget]"))return;e.preventDefault();const form=new FormData(e.target),next={};for(const k of Object.keys(defaults)){const raw=form.get(k),v=Number(raw);if(raw==null||String(raw).trim()===""||!Number.isSafeInteger(v)||v<0){notice="Enter nonnegative whole-dollar amounts.";draw();return;}next[k]=v;}notice=P().patch({budget:next})?"Plan saved locally.":"Browser storage unavailable; plan may not survive reload.";draw();});
 }
 return {render,wire,currentTab};
})();
