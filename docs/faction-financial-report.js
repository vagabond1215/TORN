"use strict";
// Read-only reporting over retained observations, not a reconstructed ledger.
const tornFactionFinancialReport=(()=>{
 const H=()=>typeof module!=="undefined"?require("./faction-money-history.js"):tornFactionMoneyHistory;
 const DAY=86400000,sources=["depositFunds","giveFunds","crime"];
 const day=t=>new Date(t).toISOString().slice(0,10);
 function parseDay(x){if(typeof x!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x))throw Error("Select valid TCT dates.");const t=Date.parse(x+"T00:00:00Z");if(!Number.isSafeInteger(t)||day(t)!==x)throw Error("Select valid TCT dates.");return t;}
 function range(start,end,now=Date.now()){
  const from=parseDay(start),last=parseDay(end),today=parseDay(day(now));
  if(from>last||last>today||last-from>366*DAY)throw Error("Choose a TCT range of up to 367 days, ending no later than today.");
  return {from,to:Math.min(last+DAY,now+1),start,end};
 }
 function preset(days,now=Date.now()){if(![1,7,30,90,365].includes(days))throw Error("Invalid report preset.");const end=day(now);return {start:day(parseDay(end)-(days-1)*DAY),end};}
 const safe=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error("Report total exceeds safe integer range.");return n;};
 const norm=x=>String(x??"").trim().toLowerCase();
 function identity(row){
  const src=row.apiSource??row.source;
  if(!sources.includes(src)||typeof row.id!=="string"||!row.id||row.id.length>120||row.displaySource==="Companion")return null;
  return row.id; // same stable ID across source aliases is one observation, not two
 }
 function coverageFor(coverage,r,now){
  return sources.map(source=>{const c=coverage?.[source],valid=Number.isSafeInteger(c?.from)&&c.from>=0&&Number.isSafeInteger(c?.through)&&c.through>c.from&&c.through<=now;
   return {source,from:valid?c.from:null,through:valid?c.through:null,covered:!!valid&&c.from<r.from&&c.through>=r.to-1};});
 }
 function bucket(at,granularity){
  if(granularity==="month")return day(at).slice(0,7);
  if(granularity==="week"){const d=new Date(at),mid=parseDay(day(at));return day(mid-((d.getUTCDay()+6)%7)*DAY);}
  return day(at);
 }
 const empty=()=>({count:0,cashKnown:0,factionKnown:0,vaultIn:0,vaultOut:0,income:0,expense:0,unresolved:0});
 function add(t,x){
  t.count++;if(x.cashDelta!==null){t.cashKnown++;if(x.cashDelta>=0)t.vaultIn=safe(t.vaultIn,x.cashDelta);else t.vaultOut=safe(t.vaultOut,-x.cashDelta);}
  if(x.factionDelta!==null){t.factionKnown++;if(x.factionDelta>=0)t.income=safe(t.income,x.factionDelta);else t.expense=safe(t.expense,-x.factionDelta);}
  if(x.reason)t.unresolved++;
 }
 const known=n=>Number.isSafeInteger(n)?n:null;
 function report({rows,reviews=[],links=[],coverage={},start,end,granularity="day",now=Date.now()}){
  if(!Array.isArray(rows)||!Array.isArray(reviews)||!Array.isArray(links)||!["day","week","month"].includes(granularity))throw Error("Invalid report inputs.");
  const r=range(start,end,now),inside=x=>Number.isSafeInteger(x.at)&&x.at>=r.from&&x.at<r.to,byId=new Map(),model=H();
  // All retained rows are considered before filtering, including pairs spanning midnight.
  const parsed=rows.map(x=>model.transaction(x));
  for(const x of parsed){const id=identity(x);if(id){if(!byId.has(id))byId.set(id,[]);byId.get(id).push(x);}}
  const linked=model.linkedWithdrawalRows(parsed,links),pending=new Set(),members=new Map();
  const valid=x=>Number.isSafeInteger(x.at)&&x.at>0&&x.at<=now;
  for(const x of parsed)if(valid(x)&&norm(x.member)){const k=norm(x.member);if(!members.has(k))members.set(k,[]);members.get(k).push(x);}
  for(const x of parsed){
   if(!valid(x)||x.kind!=="Money given / withdrawal"||!Number.isSafeInteger(x.amount)||x.amount<=0)continue;
   for(const d of members.get(norm(x.member))??[])if(d.kind==="Balance adjustment"&&d.memberDelta===-x.amount&&Math.abs(x.at-d.at)<=60000){if(!linked.has(x)||!linked.has(d)||linked.get(x).linkedId!==linked.get(d).linkedId){pending.add(x);pending.add(d);}}
  }
  // A competing leg invalidates the complete linked pair, not only the shared leg.
  const pendingLinks=new Set([...pending].map(x=>linked.get(x)?.linkedId).filter(Boolean));
  for(const [row,l] of linked)if(pendingLinks.has(l.linkedId))pending.add(row);
  const uniqueReview=x=>{
   const k=model.reviewKey(x);if(!k)return null;const id=JSON.parse(k)[1],found=reviews.filter(q=>JSON.parse(q.key)[1]===id);
   if(found.length!==1||found[0].text!==x.text||found[0].at!==x.at||found[0].amount!==x.amount)return null;
   return model.reviewOptions(x).includes(found[0].category)?found[0]:null;
  };
  const out=[];
  for(const x of parsed.filter(inside)){
   const id=identity(x),q=uniqueReview(x),l=linked.get(x);
   let cashDelta=known(x.cashDelta),factionDelta=null,memberDelta=null,category=x.category??"Unclassified",account=x.account??"Unassigned",reason="",basis="Observed";
   if(!id||byId.get(id)?.length!==1){cashDelta=null;reason=id?"Conflicting or duplicate stable identity":"No verified API identity";category="Unresolved identity";account="Unassigned";}
   else if(l){
    category=l.linkedRole==="debit"||l.linkedRole==="cash"?"Player withdrawal":"Linked withdrawal (unresolved)";account="Player account";basis="Local link review";
    if(["debit","cash"].includes(l.linkedRole)&&!pending.has(x)){factionDelta=0;memberDelta=l.linkedRole==="debit"?known(x.memberDelta):0;}
    else reason="Linked evidence incomplete, conflicting or competing";
   }else if(pending.has(x)){reason="Possible unconfirmed debit/cash pair";category="Unresolved withdrawal";account="Unassigned";}
   else if(q){const e=model.reviewEffect(x,q.category);factionDelta=known(e.factionDelta);memberDelta=known(e.memberDelta);category=q.category;account=q.account;basis="Local classification";if(factionDelta===null)reason="Reviewed but faction effect unknown";}
   else if(["OC income","OC payout","War payout","Donation","Player deposit"].includes(x.category)){factionDelta=known(x.factionDelta);memberDelta=known(x.memberDelta);if(x.category==="Player deposit")account="Player account";if(factionDelta===null)reason="Faction effect unknown";}
   else{reason="Unclassified faction effect";category="Unclassified";account="Unassigned";}
   if(cashDelta===null&&!reason)reason="Vault effect unknown";
   out.push({id,at:x.at,text:x.text,category,account,basis,cashDelta,memberDelta,factionDelta,reason});
  }
  const totals=empty(),categories=new Map(),accounts=new Map(),trends=new Map();
  const group=(map,k,x)=>{if(!map.has(k))map.set(k,empty());add(map.get(k),x);};
  for(const x of out){add(totals,x);group(categories,x.category,x);group(accounts,x.account,x);group(trends,bucket(x.at,granularity),x);}
  const sorted=map=>[...map].map(([name,t])=>({name,...t,net:safe(t.income,-t.expense)})).sort((a,b)=>a.name.localeCompare(b.name));
  const cov=coverageFor(coverage,r,now);
  return {range:r,granularity,coverage:cov,coverageComplete:cov.every(x=>x.covered),totals:{...totals,net:safe(totals.income,-totals.expense),vaultNet:safe(totals.vaultIn,-totals.vaultOut)},categories:sorted(categories),accounts:sorted(accounts),trends:sorted(trends),rows:out.sort((a,b)=>b.at-a.at),unresolved:out.filter(x=>x.reason)};
 }
 // Journal attribution is separate from movement totals and uses original evidence dates.
 function warAttributions(records,links,r){
  const active=new Map();
  for(const q of records){if(q.kind==="revoke"){active.delete(q.target);}else active.set(q.id,q);}
  const byLink=new Map(links.map(x=>[x.id,x])),wars=new Map(),same=(a,b)=>a.at===b.at&&a.text===b.text&&JSON.parse(a.key)[1]===JSON.parse(b.key)[1];
  for(const q of active.values()){
   const at=q.kind==="credit"?q.credit.at:q.cash.at;
   if(at<r.from||at>=r.to)continue;
   if(!wars.has(q.warId))wars.set(q.warId,{warId:q.warId,credited:0,cash:0,credits:0,withdrawals:0,conflicts:0});
   const w=wars.get(q.warId);
   if(q.kind==="credit"){w.credited=safe(w.credited,q.amount);w.credits++;}
   else{const l=byLink.get(q.linkId);if(!l||l.memberId!==q.memberId||l.amount!==q.amount||!same(l.cash,q.cash)||!same(l.debit,q.debit)){w.conflicts++;continue;}w.cash=safe(w.cash,q.amount);w.withdrawals++;}
  }
  return {wars:[...wars.values()].sort((a,b)=>b.warId-a.warId),corrections:records.filter(q=>q.kind==="revoke"&&q.at>=r.from&&q.at<r.to).length};
 }
 return {range,preset,report,warAttributions};
})();
if(typeof module!=="undefined")module.exports=tornFactionFinancialReport;
