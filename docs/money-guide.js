"use strict";
const tornMoneyGuide=(()=>{
 const tabs=[["overview","Overview"],["banking","Banking"],["investments","Investments"],["cashflow","Cash Flow Plan"],["history","History"]];
 const M=tornMoneyModel,esc=tornWorkspace.esc,panel=tornWorkspace.panel;
 const defaults={income:0,training:0,war:0,other:0,reserve:0};
 const quoteDefaults={principal:"",terms:[{days:"7",interest:"",fees:"0"},{days:"30",interest:"",fees:"0"},{days:"90",interest:"",fees:"0"}]};
 let prefs=null,owner=null,notice="",page=0;
 const P=()=>prefs??=tornWorkspace.preference("money",tabs,{tab:"overview",budget:defaults,bankQuotes:quoteDefaults,stockStress:10,horizon:4});
 const currentTab=()=>P().get().tab;
 const fmt=x=>typeof x==="number"&&Number.isFinite(x)?x.toLocaleString("en-US",{maximumFractionDigits:2}):"—";
 const percent=x=>typeof x==="number"&&Number.isFinite(x)?fmt(x)+"%":"—";
 const cash=x=>typeof x==="number"&&Number.isFinite(x)?(x<0?"-$":"$")+fmt(Math.abs(x)):"—";
 const dateFormat=()=>typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js");
 const time=x=>Number.isFinite(x)&&x>0?dateFormat().utc(x,false,true):"Not observed";
 const data=()=>tornGuideApi.isConnected()?tornGuideApi.state.data:{};
 const balances=()=>M.balances(data().money);
 const source=k=>tornWorkspace.apiSource(({money:"Balances",networth:"Net worth",stocks:"Holdings",stockCatalog:"Stock catalog",itemCatalog:"Item valuation catalog"})[k]??k,k);
 const metrics=items=>'<div class="workspace-metrics">'+items.map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join("")+'</div>';
 const table=(cols,rows)=>'<div class="workspace-table-wrap"><table class="crime-table workspace-table"><thead><tr>'+cols.map(x=>'<th scope="col">'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((x,i)=>'<td data-label="'+esc(cols[i])+'">'+esc(x)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
 const capacity=()=>M.deployable(balances().wallet,budget());
 function overview(){
  const b=balances(),n=M.networth(data().networth);
  return panel("Personal balances",metrics([["Wallet",cash(b.wallet)],["City bank principal",cash(b.city)],["Cayman bank",cash(b.cayman)],["Vault",cash(b.vault)],["Points",fmt(b.points)],["Reported net worth",cash(n)]])+source("money")+source("networth")+'<p class="fine-print">Locked deposits and wallet are separate. Net worth is the server-reported value, not a sum of these tiles.</p>')+
   (tornGuideApi.isConnected()?networthPanel():panel("Net worth","<p>Connect an account to see the existing net-worth breakdown.</p>"))+
   panel("Financial planning",metrics([["Wallet after planned costs and reserve",cash(capacity())]])+'<p class="fine-print">Funding estimate protects manually planned weekly costs and reserve (zero until entered); excludes future income and locked assets. Review the cash flow plan first.</p><p><button type="button" data-workspace-route="money" data-workspace-tab="cashflow">Open weekly cash flow plan</button> <a href="#stocks">Stock Market</a> · <a href="#log">Activity Log</a></p>');
 }
 const inputNum=(v,decimal=false)=>typeof v==="string"&&v.trim()!==""&&(decimal?/^\d+(?:\.\d{1,4})?$/:/^\d+$/).test(v)?Number(v):null;
 function quoteSettings(){
  const q=P().get().bankQuotes,clean=(x,d)=>typeof x==="string"&&x.length<=24?x:d;
  return {principal:clean(q?.principal,""),terms:quoteDefaults.terms.map((d,i)=>Object.fromEntries(Object.entries(d).map(([k,v])=>[k,clean(q?.terms?.[i]?.[k],v)])))};
 }
 const quotedValues=q=>q.terms.map(x=>M.bankQuote(inputNum(q.principal),inputNum(x.days),inputNum(x.interest,true),inputNum(x.fees)));
 function bankComparison(){
  const q=quoteSettings(),principal=inputNum(q.principal),cap=capacity(),values=quotedValues(q);
  const best=values.map((v,i)=>({v,i})).filter(x=>x.v).sort((a,b)=>b.v.annual-a.v.annual||a.v.days-b.v.days)[0];
  const field=(name,value,label,step="1",min="0",max="9007199254740991")=>'<label>'+esc(label)+'<input type="number" name="'+name+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+esc(value)+'"></label>';
  return panel("Bank interest and ROI comparison",'<p class="fine-print">Enter the actual offered total term interest percentage (not APR) and any costs. Editable default durations are examples, not verified offers. All quotes use the same principal. No live rate assumed.</p><form data-money-quotes class="money-budget">'+field("principal",q.principal,"Principal ($)")+'<div class="money-quote-grid">'+q.terms.map((t,i)=>'<fieldset><legend>Quote '+(i+1)+'</legend>'+field("days"+i,t.days,"Duration (days)","1","1","3650")+field("interest"+i,t.interest,"Total term interest (%)","0.0001","0","1000")+field("fees"+i,t.fees,"Total costs ($)")+'</fieldset>').join("")+'</div><div class="attack-actions"><button type="submit">Save comparison</button></div></form>'+metrics([["Protected-wallet capacity",cash(cap)],["Additional funding needed",cash(M.funding(principal,cap))],["Highest simple annualized ROI",best?percent(best.v.annual):"—"]])+table(["Quote","Term","Gross interest","Net profit","Maturity value","Term ROI","Annualized ROI"],values.map((v,i)=>["#"+(i+1)+(best?.i===i?" · highest annualized":""),v?v.days+" days":"—",cash(v?.gross),cash(v?.net),cash(v?.maturity),percent(v?.roi),percent(v?.annual)]))+'<p class="fine-print">Risk / reward: a stated bank quote gives a defined term return if honored; capital is locked until maturity, limiting liquidity and other opportunities. Annualized ROI = net term ROI × 365 / days; no reinvestment, future rates or compounding assumed. Check active investment, bank limits, perks and eligibility in Torn.</p>');
 }
 function banking(){
  const b=balances(),now=Date.now();
  const state=b.bankActive===null?"Not observed":b.bankActive===false?"No active investment":b.until===null?"Investment observed":b.until<=now?"Maturity time reached":"Investment in progress";
  return panel("City bank",metrics([["Status",state],["Principal",cash(b.city)],["Reported profit",cash(b.profit)],["Reported term ROI",percent(b.city>0&&b.profit!==null?100*b.profit/b.city:null)],["Maturity",b.until?time(b.until):"—"]])+(b.bankActive&&b.until>now?'<p>Time remaining: <strong data-money-deadline="'+b.until+'">'+esc(tornTctClock.formatDuration((b.until-now)/1000))+'</strong></p>':"")+source("money")+'<p class="fine-print">Reported profit is not cash already received. Maturity is not confirmation of collection. Current offered rates must be checked at the bank.</p><p><a href="https://www.torn.com/bank.php" target="_blank" rel="noopener noreferrer">Open Torn bank</a></p>')+
   bankComparison()+panel("Other cash locations",metrics([["Cayman bank",cash(b.cayman)],["Vault",cash(b.vault)],["Wallet",cash(b.wallet)]])+'<p class="fine-print">No automatic transfers or deposits.</p>');
 }
 function opportunityPanel(){
  const d=data(),cat=d.stockCatalog?.stocks,rows=cat?stockRows():[],stress=Number.isFinite(P().get().stockStress)&&P().get().stockStress>=0&&P().get().stockStress<=100?P().get().stockStress:10,cap=capacity();
  const entries=rows.map(r=>({r,o:M.stockOpportunity(r,stress,cap)})),ranked=entries.filter(x=>x.o.nextRoi!==null).sort((a,b)=>b.o.nextRoi-a.o.nextRoi||a.r.ticker.localeCompare(b.r.ticker)),others=entries.filter(x=>x.o.nextRoi===null);
  const bank=quotedValues(quoteSettings()).filter(Boolean).sort((a,b)=>b.annual-a.annual)[0];
  const line=({r,o})=>[r.ticker+" · "+r.name+(r.shares==null?" (first-block proxy)":""),o.kind==="cash"?"Cash dividend":o.kind==="item"?"Item value estimate":o.kind==="passive"?"Passive perk":"Unpriced reward",cash(o.full),cash(o.additional),cash(o.shortfall),percent(o.nextRoi),percent(o.down)+" / "+percent(o.up),bank&&o.nextRoi!==null?fmt(o.nextRoi-bank.annual)+" pp":"—"];
  return panel("Risk / reward and funding comparison",'<p class="fine-print">Ranked by annualized next-block benefit yield on full incremental block value, regardless of wallet. Partial shares reduce funding needed, not the ROI denominator. If holdings are unknown, first-block yield is a proxy and funding is unknown.</p>'+metrics([["Protected-wallet capacity",cash(cap)],["Best saved bank quote (annualized)",percent(bank?.annual)],["Priced stock opportunities",fmt(ranked.length)]])+source("money")+source("stockCatalog")+source("itemCatalog")+'<form data-money-stress class="money-budget"><div class="money-budget-inputs"><label>Stock price stress ± (%)<input name="stress" type="number" min="0" max="100" step="0.1" value="'+stress+'" required></label></div><div class="attack-actions"><button type="submit">Apply stress</button><button type="button" data-workspace-route="money" data-workspace-tab="banking">Compare bank interest</button></div></form>'+
  (entries.length?table(["Stock","Reward type","Full next block","Additional cash","Funding gap","Annual yield","1-year stress down / up","Yield minus bank (pp)"],[...ranked,...others].map(line)):'<p>Stock catalog not observed. Connect or refresh Investments to compare opportunities.</p>')+'<p class="fine-print">Stock stress = one year of annualized benefit value plus or minus the selected price move on the full block. No price probabilities, guarantee, reinvestment or selling fees assumed. Item rewards have additional resale/valuation risk. Passive or unpriced benefits cannot be ranked as cash ROI. Bank comparison is a yield spread, not a risk-adjusted expected return.</p>');
 }
 function investments(){
  const raw=data().stocks?.stocks,cat=data().stockCatalog?.stocks,known=Array.isArray(raw)&&Array.isArray(cat);
  const rows=known?stockRows().filter(x=>x.shares>0):[];
  const covered=known&&raw.every(x=>cat.some(c=>Number(c.id)===Number(x.id))&&x.shares!=null&&Number.isFinite(Number(x.shares)))&&rows.length===raw.filter(x=>Number(x.shares)>0).length;
  const sum=k=>covered&&rows.every(x=>typeof x[k]==="number"&&Number.isFinite(x[k]))?rows.reduce((n,x)=>n+x[k],0):null;
  return panel("Stock portfolio",metrics([["Observed holdings",known?fmt(raw.length):"—"],["Market value",cash(sum("value"))],["Unrealized gain / loss",cash(sum("profit"))],["Active benefit holdings",known?fmt(rows.filter(x=>x.active).length):"—"]])+source("stocks")+source("stockCatalog")+
  (known?(rows.length?table(["Stock","Shares","Market value","Unrealized gain / loss","Benefit"],rows.map(x=>[x.ticker+" · "+x.name,fmt(x.shares),cash(x.value),cash(x.profit),x.active?(x.ready?"Ready":x.passive?"Passive":"Active"):"Not unlocked"])):raw.length?"<p>Holdings reported; details incomplete.</p>":"<p>No holdings reported.</p>"):"<p>Stock observations are not loaded.</p>")+
  '<p class="fine-print">Market values fluctuate; unrealized change is not received income. Incomplete holdings or cost basis prevents full portfolio totals.</p><p><a href="#stocks">Open full Stock Market and benefit analysis</a></p>')+opportunityPanel();
 }
 const budget=()=>{const b=P().get().budget;return Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,Number.isSafeInteger(b?.[k])&&b[k]>=0?b[k]:v]));};
 function cashflow(){
  const b=budget(),p=M.plan(balances().wallet,b),weeks=Number.isSafeInteger(P().get().horizon)&&P().get().horizon>=1&&P().get().horizon<=52?P().get().horizon:4,h=M.horizonPlan(balances().wallet,b,weeks),labels={income:"Expected weekly income",training:"Training and consumables",war:"War / faction expenses",other:"Other expenses",reserve:"Minimum wallet reserve"};
  return panel("Weekly cash flow plan",'<p class="fine-print">Manual estimates, separate from actual activity. Enter expected cash receipts and expenses; bank and stock balances are not treated as spendable.</p><form data-money-budget class="money-budget"><div class="money-budget-inputs">'+Object.entries(labels).map(([k,v])=>'<label>'+esc(v)+' ($)<input type="number" name="'+k+'" min="0" max="9007199254740991" step="1" required value="'+b[k]+'"></label>').join("")+'</div><div class="attack-actions"><label>Projection weeks <input type="number" name="horizon" min="1" max="52" step="1" required value="'+weeks+'"></label><button type="submit">Save plan</button></div></form>'+metrics([["Weekly expenses",cash(p.expenses)],["Planned net cash flow",cash(p.net)],["Projected wallet",cash(p.after)],["Above reserve",cash(p.available)],["Reserve shortfall",cash(p.shortfall)],["Wallet after planned costs and reserve",cash(capacity())],["Projected wallet after "+weeks+" weeks",cash(h?.ending)],["Projected reserve shortfall",cash(h?.shortfall)]])+'<p class="fine-print">Projection repeats the entered weekly net flow from the observed wallet. Future income is not deployable today. Reserve shortfall is not debt. No transactions are posted.</p>');
 }
 function history(){
  const v=tornGuideApi.isConnected()?tornGuideApi.moneyHistoryView?.():null,rows=v?.rows??[],pages=Math.max(1,Math.ceil(rows.length/30));
  page=Math.max(0,Math.min(page,pages-1));
  const value=(r,k)=>r.values?.[k]?.value??null,change=M.change(rows,"networth"),wallet=M.change(rows,"wallet");
  const cell=(r,k,format=cash)=>r.values?.[k]?format(value(r,k))+" · "+dateFormat().utcTime(r.values[k].at):"—";
  return panel("Retained daily balance observations",metrics([["Observed days",v?.loaded?fmt(rows.length):"—"],["Wallet change",cash(wallet?.delta)],["Net-worth change",cash(change?.delta)]])+
  '<p class="fine-print">'+(!v?.verified?"Verified account connection required to read the private archive.":!v.loaded?"Restoring saved observations.":v.error?"Browser storage unavailable; latest values may be session-only.":"IndexedDB · newest known observation per field per TCT day.")+'</p>'+
  (rows.length?table(["Day (TCT)","Wallet / time","City bank / time","Cayman / time","Vault / time","Points / time","Net worth / time"],rows.slice(page*30,(page+1)*30).map(r=>[dateFormat().day(r.day),cell(r,"wallet"),cell(r,"city"),cell(r,"cayman"),cell(r,"vault"),cell(r,"points",fmt),cell(r,"networth")])):"<p>No retained observations yet.</p>")+
  '<div class="attack-actions"><button type="button" data-money-page="-1" '+(page===0?"disabled":"")+'>Previous</button><span>Page '+(page+1)+' / '+pages+'</span><button type="button" data-money-page="1" '+(page>=pages-1?"disabled":"")+'>Next</button></div><p class="fine-print">Observation gaps remain gaps. Changes between balances include transfers, spending, and asset valuation; they do not establish income or profit. History begins when verified observations are saved.</p><p><a href="#log">Inspect observed activity in Log</a></p>');
 }
 function render(){
  const id=tornGuideApi.state.identity?.id??"guest";if(id!==owner){owner=id;notice="";page=0;}
  const tab=currentTab(),connected=tornGuideApi.isConnected();
  const head='<div class="activity-workspace">'+tornWorkspace.navigation("money","Money",tabs,tab,{connected,busy:tornGuideApi.state.loading})+'<div class="activity-workspace-content">'+(notice?'<p class="fine-print" role="status">'+esc(notice)+'</p>':"");
  return head+({overview,banking,investments,cashflow,history}[tab])()+'</div></div>';
 }
 function wire(view){
  if(view.dataset.moneyBound)return;view.dataset.moneyBound="1";
  const draw=()=>{if(location.hash==="#money")view.innerHTML=render()+tornToolsGuide.contextLinks("money");};
  const load=force=>{if(tornGuideApi.isConnected())void tornGuideApi.loadPage("money",force).catch(()=>{}).finally(draw);};
  view.addEventListener("click",e=>{if(location.hash!=="#money")return;const b=e.target.closest('[data-workspace-route="money"],[data-workspace-refresh="money"],[data-money-page]');if(!b||b.disabled)return;
   if(b.dataset.workspaceTab&&tabs.some(x=>x[0]===b.dataset.workspaceTab)){P().patch({tab:b.dataset.workspaceTab});notice="";page=0;draw();view.querySelector('[data-workspace-route="money"][data-workspace-tab="'+currentTab()+'"]')?.focus({preventScroll:true});load(false);}
   else if(b.hasAttribute("data-workspace-refresh")){tornWorkspace.beginRefresh(b);load(true);}
   else if(b.dataset.moneyPage){page+=Number(b.dataset.moneyPage);draw();}
  });
  view.addEventListener("submit",e=>{if(location.hash!=="#money"||owner!==(tornGuideApi.state.identity?.id??"guest")||!e.target.matches("[data-money-budget],[data-money-quotes],[data-money-stress]"))return;e.preventDefault();const form=new FormData(e.target),next={};
   if(e.target.matches("[data-money-quotes]")){const q={principal:String(form.get("principal")??""),terms:quoteDefaults.terms.map((_,i)=>({days:String(form.get("days"+i)??""),interest:String(form.get("interest"+i)??""),fees:String(form.get("fees"+i)??"")}))};if(q.principal!==""&&(!Number.isSafeInteger(inputNum(q.principal))||inputNum(q.principal)<1)||q.terms.some(x=>x.interest!==""&&!M.bankQuote(1,inputNum(x.days),inputNum(x.interest,true),inputNum(x.fees)))){notice="Enter a positive principal and valid quoted term rates and costs.";draw();return;}notice=P().patch({bankQuotes:q})?"Bank comparison saved locally.":"Browser storage unavailable; comparison may not survive reload.";draw();return;}
   if(e.target.matches("[data-money-stress]")){const stress=inputNum(String(form.get("stress")??""),true);if(stress===null||stress<0||stress>100){notice="Enter a stress percentage between 0 and 100.";draw();return;}notice=P().patch({stockStress:stress})?"Stress scenario saved.":"Browser storage unavailable.";draw();return;}for(const k of Object.keys(defaults)){const raw=form.get(k),v=Number(raw);if(raw==null||String(raw).trim()===""||!Number.isSafeInteger(v)||v<0){notice="Enter nonnegative whole-dollar amounts.";draw();return;}next[k]=v;}const horizon=Number(form.get("horizon"));if(!Number.isSafeInteger(horizon)||horizon<1||horizon>52){notice="Enter 1 to 52 projection weeks.";draw();return;}notice=P().patch({budget:next,horizon})?"Plan saved locally.":"Browser storage unavailable; plan may not survive reload.";draw();});
 }
 return {render,wire,currentTab};
})();
