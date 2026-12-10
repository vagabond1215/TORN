"use strict";
// Read-only Torn vault reconciliation and non-authoritative earmark drafts.
const tornFactionLedgerModel=(()=>{
 const amount=(n,label,signed=false)=>{if(!Number.isSafeInteger(n)||(!signed&&n<0))throw Error("Invalid "+label);return n;};
 const sum=(rows,fn)=>{let n=0n;for(const x of rows)n+=BigInt(fn(x));if(n>BigInt(Number.MAX_SAFE_INTEGER)||n<BigInt(Number.MIN_SAFE_INTEGER))throw Error("Balance total exceeds safe range.");return Number(n);};
 function balances(payload,roster){
  const b=payload?.balance;
  if(!b?.faction||!Array.isArray(b.members)||!Array.isArray(roster))throw Error("Incomplete faction balance snapshot.");
  const vault=amount(b.faction.money,"vault money"),points=amount(b.faction.points,"vault points"),ids=new Set(),current=new Map(roster.map(x=>[x.id,x]));
  if(current.size!==roster.length||roster.some(x=>!Number.isSafeInteger(x.id)||x.id<=0))throw Error("Invalid current roster.");
  const rows=b.members.map(x=>{
   if(!Number.isSafeInteger(x.id)||x.id<=0||ids.has(x.id)||typeof x.username!=="string"||!x.username.trim())throw Error("Invalid or duplicate player balance.");
   ids.add(x.id);
   return {id:x.id,name:x.username,money:amount(x.money,"player money",true),points:amount(x.points,"player points",true),current:current.has(x.id)};
  });
  // All current players should have a returned balance, including zeros.
  // Never infer absent player balances or permit allocation from an incomplete snapshot.
  const missing=roster.filter(x=>!ids.has(x.id)).map(x=>({id:x.id,name:x.name,money:null,points:null,current:true}));
  const netMembers=sum(rows,x=>x.money),positiveMembers=sum(rows,x=>Math.max(0,x.money)),memberPoints=sum(rows,x=>x.points);
  const factionMoney=missing.length?null:amount(vault-netMembers,"net faction funds",true);
  const liquid=missing.length?null:Math.max(0,amount(vault-positiveMembers,"liquid faction funds",true));
  return {vault,points,netMembers,positiveMembers,memberPoints,factionMoney,liquid,missing:missing.length,members:[...rows,...missing].sort((a,b)=>Number(b.current)-Number(a.current)||a.name.localeCompare(b.name)||a.id-b.id)};
 }
 function earmarks(cash,accounts){
  const seen=new Set(["general"]);
  const rows=accounts.map(x=>{
   const name=String(x.name??"").trim(),k=name.toLowerCase();
   if(!name||name.length>60||seen.has(k))throw Error("Account names must be unique (1–60 characters); General is the remainder.");
   seen.add(k);return {name,amount:amount(x.amount,"earmark amount")};
  });
  const reserved=sum(rows,x=>x.amount);
  if(cash!==null&&(!Number.isSafeInteger(cash)||cash<0||reserved>cash))throw Error("Earmarks exceed available faction cash.");
  return {rows,reserved,general:cash===null?null:cash-reserved};
 }
 function newAccountName(value,accounts){
  const name=String(value??"").trim();
  if(!name||name.length>60||name.toLowerCase()==="general"||accounts.some(x=>String(x.name).trim().toLowerCase()===name.toLowerCase()))throw Error("Enter a unique account name (1–60 characters). General is reserved.");
  return name;
 }
 function parseMoney(value){const s=String(value).trim().replace(/^\$/,"").replaceAll(",","");if(!/^\d+$/.test(s))return null;const n=Number(s);return Number.isSafeInteger(n)?n:null;}
 // Archive only the necessary verified fields, never the key, metadata or arbitrary API data.
 function balanceRecord(payload,roster,scope,at=Date.now()){
  if(!Number.isSafeInteger(scope?.owner)||scope.owner<=0||!Number.isSafeInteger(scope?.faction)||scope.faction<=0||!Number.isSafeInteger(at)||at<=0||at>Date.now())throw Error("Invalid balance archive scope or time.");
  const snapshot=balances(payload,roster);
  // Missing roster rows are unknown, not invalidating observed balances.
  const b=payload.balance;
  return {version:1,owner:scope.owner,faction:scope.faction,at,payload:{balance:{faction:{money:b.faction.money,points:b.faction.points},members:b.members.map(x=>({id:x.id,username:x.username,money:x.money,points:x.points}))}}};
 }
 function restoreBalance(record,scope,roster,now=Date.now()){
  if(record?.version!==1||record.owner!==scope?.owner||record.faction!==scope?.faction||!Number.isSafeInteger(record.at)||record.at<=0||record.at>now)return null;
  try{
   const snapshot=balances(record.payload,roster),members=new Map(snapshot.members.map(x=>[x.id,{...x,observedAt:x.money===null?null:record.at,retained:false}]));
   const current=new Set(roster.map(x=>x.id));
   for(const x of Array.isArray(record.retained)?record.retained.slice(0,5000):[]){
    if(!Number.isSafeInteger(x?.id)||x.id<=0||typeof x.name!=="string"||!x.name.trim()||!Number.isSafeInteger(x.money)||!Number.isSafeInteger(x.points)||!Number.isSafeInteger(x.observedAt)||x.observedAt<=0||x.observedAt>record.at)continue;
    const existing=members.get(x.id);
    if(existing&&existing.money!==null)continue;
    members.set(x.id,{id:x.id,name:existing?.name??x.name,money:x.money,points:x.points,current:current.has(x.id),observedAt:x.observedAt,retained:true});
   }
   // Retained individual amounts are display-only, not inputs to current vault reconciliation.
   snapshot.members=[...members.values()].sort((a,b)=>Number(b.current)-Number(a.current)||a.name.localeCompare(b.name)||a.id-b.id);
   return {snapshot,at:record.at,record};
  }catch{return null;}
 }
 function chooseBalance(old,next,scope,roster,now=Date.now()){
  const incoming=restoreBalance(next,scope,roster,now);
  if(!incoming)throw Error("Invalid balance archive update.");
  const prior=restoreBalance(old,scope,roster,now);
  if(prior&&prior.at>=incoming.at)return old;
  const observed=new Set(next.payload.balance.members.map(x=>x.id)),retainedById=new Map();
  for(const x of [...(prior?.snapshot.members??[]),...incoming.snapshot.members]){
   if(x.money===null||observed.has(x.id)||!Number.isSafeInteger(x.observedAt))continue;
   if(!retainedById.has(x.id)||retainedById.get(x.id).observedAt<x.observedAt)retainedById.set(x.id,x);
  }
  const retained=[...retainedById.values()].sort((a,b)=>b.observedAt-a.observedAt).slice(0,5000).map(x=>({id:x.id,name:x.name,money:x.money,points:x.points,observedAt:x.observedAt}));
  return {...next,retained};
 }
 function sortPlayers(rows,field="name",direction="asc"){
  if(!["name","id","money","points"].includes(field)||!["asc","desc"].includes(direction))throw Error("Invalid player sort.");
  const nameOrder=(a,b)=>String(a.name??a.id).localeCompare(String(b.name??b.id))||a.id-b.id;
  const sign=direction==="desc"?-1:1;
  return [...rows].sort((a,b)=>{
   if(field==="name")return sign*nameOrder(a,b);
   const av=a[field],bv=b[field],ak=Number.isFinite(av),bk=Number.isFinite(bv);
   if(ak!==bk)return ak?-1:1; // Unknowns remain last in either direction.
   return (ak&&av!==bv?(av<bv?-1:1)*sign:0)||nameOrder(a,b);
  });
 }
 // Local-only reviewed war earmarks. No vault, player balance or canonical ledger mutation.
 const receiptKey=s=>{
  if(!Number.isSafeInteger(s?.owner)||s.owner<=0||!Number.isSafeInteger(s?.faction)||s.faction<=0)throw Error("Verified faction scope required.");
  return "torn-guide:war-earmarks:v1:"+JSON.stringify([s.owner,s.faction]);
 };
 function receipt(q){
  if(!Number.isSafeInteger(q?.warId)||q.warId<=0||!Number.isSafeInteger(q.end)||q.end<=0||!Number.isSafeInteger(q.rulesAt)||q.rulesAt<=0||!Array.isArray(q.rows)||q.rows.length>500)throw Error("Invalid completed-war allocation.");
  const pool=amount(q.pool,"allocation pool"),rows=earmarks(pool,q.rows).rows;
  if(rows.some(x=>/^(?:general(?: funds)?|xanax)$/i.test(x.name)))throw Error("Reserved war account.");
  return {warId:q.warId,end:q.end,rulesAt:q.rulesAt,pool,rows:rows.filter(x=>x.amount>0).sort((a,b)=>a.name.toLowerCase().localeCompare(b.name.toLowerCase()))};
 }
 function readJournal(storage,s){
  const raw=storage.getItem(receiptKey(s));
  if(raw===null)return {receipts:[],reviews:[],accountEvents:[],transfers:[],corrections:[],links:[]};
  if(typeof raw!=="string"||raw.length>1048576)throw Error("Local war earmarks exceed storage limit.");
  const v=JSON.parse(raw);
  if(![1,2,3,4,5].includes(v?.version)||v.owner!==s.owner||v.faction!==s.faction||!Array.isArray(v.receipts)||v.receipts.length>1000)throw Error("Invalid local war earmark archive.");
  const ids=new Set();
  const receipts=v.receipts.map(x=>{const q=receipt(x);if(ids.has(q.warId))throw Error("Duplicate local war receipt.");ids.add(q.warId);return q;});
  const reviews=v.reviews??[];if(!Array.isArray(reviews)||reviews.length>2000)throw Error("Invalid transaction reviews.");
  const seen=new Set(),clean=reviews.map(x=>{const q=reviewRecord(x);if(seen.has(q.key))throw Error("Duplicate transaction review.");seen.add(q.key);return q;});
  const events=v.version===1?[]:v.accountEvents;
  if(!Array.isArray(events)||events.length>2000)throw Error("Invalid account journal.");
  const transfers=v.version>=3?v.transfers:[];
  if(!Array.isArray(transfers)||transfers.length>2000)throw Error("Invalid internal transfer journal.");
  const transferIds=new Set(),moves=transfers.map(x=>{const q=transferRecord(x);if(transferIds.has(q.id))throw Error("Duplicate transfer ID.");transferIds.add(q.id);return q;});
  const corrections=v.version>=4?v.corrections:[];
  if(!Array.isArray(corrections)||corrections.length>2000)throw Error("Invalid correction journal.");
  const links=v.version===5?v.links:[];
  if(!Array.isArray(links)||links.length>2000)throw Error("Invalid linked withdrawal journal.");
  const journal={receipts,reviews:clean,accountEvents:events.map(accountEvent),transfers:moves,corrections:corrections.map(correctionRecord),links:links.map(linkRecord)};accountBalances(journal);linkState(journal);return journal;
 }
 function accountEvent(x){
  const name=typeof x?.name==="string"?x.name.trim():"",kind=x?.kind;
  if(!name||name.length>60||/^(?:general(?: funds)?|player account)$/i.test(name)||!["create","remove","opening"].includes(kind)||!Number.isSafeInteger(x.at)||x.at<=0||x.at>8640000000000000)throw Error("Invalid account event.");
  const n=amount(x.amount,"opening earmark"),note=typeof x.note==="string"?x.note.trim():"";
  if(kind==="opening"?n<=0||!note||note.length>500:n!==0||note!=="")throw Error("Invalid opening record.");
  return {kind,name,amount:n,at:x.at,note};
 }
 // Corrections never change the original transfer, review or observed balance.
 function correctionRecord(x){
  const note=typeof x?.note==="string"?x.note.trim():"";
  if(typeof x?.id!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(x.id)||!["reverse-transfer","review","unlink-withdrawal"].includes(x.kind)||typeof x.target!=="string"||!x.target||x.target.length>300||!note||note.length>500||!Number.isSafeInteger(x.at)||x.at<=0||x.at>8640000000000000)throw Error("Invalid correction record.");
  const base={id:x.id,kind:x.kind,target:x.target,note,at:x.at};
  if(x.kind!=="review")return base;
  if(x.previous!==null&&(typeof x.previous!=="string"||!x.previous))throw Error("Invalid review revision.");
  return {...base,previous:x.previous,replacement:reviewRecord(x.replacement)};
 }
 function correctionState(journal){
  const transfers=new Map(journal.transfers.map(x=>[x.id,x])),reversed=new Set(),ids=new Set(),reviews=new Map(journal.reviews.map(x=>[x.key,{original:x,current:x,revision:null}]));
  for(const q of journal.corrections){
   if(ids.has(q.id))throw Error("Duplicate correction ID.");ids.add(q.id);
   if(q.kind==="unlink-withdrawal")continue;
   if(q.kind==="reverse-transfer"){
    const t=transfers.get(q.target);if(!t||reversed.has(q.target)||q.at<t.at)throw Error("Missing or already reversed transfer.");reversed.add(q.target);
   }else{
    const r=reviews.get(q.target),n=q.replacement;
    if(!r||r.revision!==q.previous||q.at<r.current.reviewedAt||n.reviewedAt!==q.at||n.key!==r.original.key||n.at!==r.original.at||n.text!==r.original.text||n.amount!==r.original.amount)throw Error("Stale review revision or changed observation.");
    reviews.set(q.target,{original:r.original,current:n,revision:q.id});
   }
  }
  return {reviews:[...reviews.values()],reversed};
 }
 function reviewRevisions(storage,s){return correctionState(readJournal(storage,s)).reviews;}
 function correctionAudit(storage,s){return readJournal(storage,s).corrections;}
 function saveCorrection(storage,s,input,cash){
  const q=correctionRecord(input),journal=readJournal(storage,s),old=journal.corrections.find(x=>x.id===q.id);
  if(old){if(JSON.stringify(old)===JSON.stringify(q))return "corrected";throw Error("Correction ID conflict.");}
  if(q.kind==="unlink-withdrawal"){
   if(journal.corrections.length>=2000)throw Error("Correction journal capacity reached; nothing removed.");
   const next={...journal,corrections:[...journal.corrections,q]};linkState(next);writeJournal(storage,s,next);return "corrected";
  }
  if(!Number.isSafeInteger(cash)||cash<0)throw Error("Complete verified balance observation required.");
  if(journal.corrections.length>=2000)throw Error("Correction journal capacity reached; nothing removed.");
  const next={...journal,corrections:[...journal.corrections,q]};correctionState(next);
  if(q.kind==="reverse-transfer"){
   const t=journal.transfers.find(x=>x.id===q.target),before=combinedEarmarks(journal,[],cash);
   const available=t.to==="General"?before.general:before.rows.find(x=>x.name.toLowerCase()===t.to.toLowerCase())?.amount;
   if(available==null||available<t.amount)throw Error("Reversal exceeds source balance.");
  }
  combinedEarmarks(next,[],cash);writeJournal(storage,s,next);return "corrected";
 }
 // Local associations are evidence only, never a new cash posting.
 const historyModel=()=>typeof module!=="undefined"?require("./faction-money-history.js"):tornFactionMoneyHistory;
 const observationId=key=>JSON.parse(key)[1];
 function linkLeg(x){
  if(typeof x?.key!=="string"||x.key.length>300||typeof x.text!=="string"||!x.text||x.text.length>4000||!Number.isSafeInteger(x.at)||x.at<=0||x.at>8640000000000000)throw Error("Invalid linked observation.");
  const k=JSON.parse(x.key);
  if(!Array.isArray(k)||k.length!==2||!["giveFunds","depositFunds"].includes(k[0])||typeof k[1]!=="string"||!k[1]||k[1].length>120||JSON.stringify(k)!==x.key)throw Error("Invalid linked identity.");
  return {key:x.key,text:x.text,at:x.at};
 }
 function linkRecord(x){
  const note=typeof x?.note==="string"?x.note.trim():"";
  if(typeof x?.id!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(x.id)||!Number.isSafeInteger(x.memberId)||x.memberId<=0||!Number.isSafeInteger(x.at)||x.at<=0||x.at>8640000000000000||!note||note.length>500)throw Error("Invalid linked withdrawal.");
  const cash=linkLeg(x.cash),debit=linkLeg(x.debit),parse=leg=>{const [source,id]=JSON.parse(leg.key);return historyModel().transaction({source,id,at:leg.at,text:leg.text});},c=parse(cash),d=parse(debit),norm=v=>String(v??"").trim().toLowerCase();
  if(observationId(cash.key)===observationId(debit.key)||c.kind!=="Money given / withdrawal"||d.kind!=="Balance adjustment"||!Number.isSafeInteger(c.amount)||c.amount<=0||c.amount!==d.amount||d.memberDelta!==-c.amount||!norm(c.member)||norm(c.member)!==norm(d.member)||!norm(c.actor)||norm(c.actor)!==norm(d.actor)||Math.abs(c.at-d.at)>60000||x.at<Math.max(c.at,d.at))throw Error("Invalid debit/cash association.");
  return {id:x.id,memberId:x.memberId,at:x.at,note,cash,debit,amount:c.amount,member:c.member};
 }
 function linkState(journal){
  const all=new Map(),unlinked=new Map(),active=new Map(),used=new Set();
  for(const p of journal.links??[]){if(all.has(p.id))throw Error("Duplicate linked withdrawal ID.");all.set(p.id,p);}
  for(const c of journal.corrections)if(c.kind==="unlink-withdrawal"){
   const p=all.get(c.target);if(!p||unlinked.has(c.target)||c.at<p.at)throw Error("Missing or already unlinked withdrawal.");
   unlinked.set(c.target,c);
  }
  const reviewed=new Set(correctionState(journal).reviews.map(x=>observationId(x.original.key)));
  for(const p of all.values())if(!unlinked.has(p.id)){
   for(const leg of [p.cash,p.debit]){
    const id=observationId(leg.key);if(used.has(id)||reviewed.has(id))throw Error("Linked observation already associated or independently reviewed.");used.add(id);
   }
   active.set(p.id,p);
  }
  return {active:[...active.values()],audit:[...all.values()].map(link=>({link,unlinked:unlinked.get(link.id)??null})),used};
 }
 function linkedWithdrawals(storage,s){return linkState(readJournal(storage,s)).active;}
 function linkedWithdrawalAudit(storage,s){return linkState(readJournal(storage,s)).audit;}
 function saveLinkedWithdrawal(storage,s,input,rows,members,coverage,now=Date.now()){
  const p=linkRecord(input),journal=readJournal(storage,s),old=journal.links.find(x=>x.id===p.id);
  if(old){if(JSON.stringify(old)===JSON.stringify(p)&&linkState(journal).active.some(x=>x.id===p.id))return "confirmed";throw Error("Linked withdrawal ID conflict or already unlinked.");}
  if(p.at>now||journal.links.length>=2000)throw Error("Invalid confirmation time or linked withdrawal capacity reached.");
  const state=linkState(journal);
  if([p.cash,p.debit].some(x=>state.used.has(observationId(x.key))))throw Error("Observation already linked.");
  const reviews=correctionState(journal).reviews.map(x=>x.current),H=historyModel();
  const same=(row,leg)=>H.reviewKey(row)===leg.key&&row.at===leg.at&&row.text===leg.text;
  const candidate=H.withdrawalCandidates(rows,members,coverage,reviews,now).candidates.find(x=>x.status==="candidate"&&same(x.cash,p.cash)&&same(x.debit,p.debit));
  if(!candidate||!members.some(x=>x.current===true&&x.id===p.memberId&&String(x.name).trim().toLowerCase()===p.member.trim().toLowerCase()))throw Error("Pair evidence changed or is incomplete; review again.");
  const next={...journal,links:[...journal.links,p]};linkState(next);writeJournal(storage,s,next);return "confirmed";
 }
 function directory(journal){
  const rows=new Map(["Armory","Xanax","Events"].map(name=>[name.toLowerCase(),{name,amount:0,opened:false,warHistory:false}]));
  for(const r of journal.receipts)for(const x of r.rows){const k=x.name.toLowerCase(),p=rows.get(k);rows.set(k,{name:p?.name??x.name,amount:0,opened:false,warHistory:true});}
  const retired=new Set(),created=new Set();
  for(const x of journal.accountEvents){
   const k=x.name.toLowerCase(),p=rows.get(k);
   if(x.kind==="create"){
    if(created.has(k)||retired.has(k)||p&&!p.warHistory||["armory","xanax","events"].includes(k))throw Error("Duplicate or retired account.");
    rows.set(k,{name:x.name,amount:0,opened:false,warHistory:!!p?.warHistory});created.add(k);
   }else if(x.kind==="remove"){
    if(!p||p.opened||p.warHistory)throw Error("Cannot remove an account with financial history.");
    rows.delete(k);retired.add(k);
   }else{
    if(!p||p.opened)throw Error("Opening earmark already recorded or account missing.");
    rows.set(k,{...p,amount:x.amount,opened:true});
   }
  }
  for(const x of journal.transfers)for(const name of [x.from,x.to]){
   if(name==="General")continue;
   const p=rows.get(name.toLowerCase());if(!p)throw Error("Transfer references missing or retired account.");p.transferHistory=true;
  }
  for(const x of [...journal.reviews,...journal.corrections.filter(x=>x.kind==="review").map(x=>x.replacement)])if(x.release){
   const p=rows.get(x.account.toLowerCase());if(!p)throw Error("Expense references missing or retired account.");p.expenseHistory=true;
  }
  return [...rows.values()];
 }
 function readAccounts(storage,s){return directory(readJournal(storage,s));}
 function accountAudit(storage,s){return readJournal(storage,s).accountEvents;}
 function transferRecord(x){
  const name=v=>typeof v==="string"?v.trim():"",from=name(x?.from),to=name(x?.to),note=name(x?.note);
  if(typeof x?.id!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(x.id)||!from||!to||from.length>60||to.length>60||from.toLowerCase()===to.toLowerCase()||[from,to].some(n=>/^(?:general funds|player account)$/i.test(n)||n.toLowerCase()==="general"&&n!=="General")||!note||note.length>500||!Number.isSafeInteger(x.at)||x.at<=0||x.at>8640000000000000||!Number.isSafeInteger(x.amount)||x.amount<=0)throw Error("Invalid internal transfer.");
  return {id:x.id,from,to,amount:x.amount,note,at:x.at};
 }
 // Derive balances from immutable opening records, gross war allocations,
 // internal reallocations and each reviewed expense exactly once.
 function accountBalances(journal){
  const rows=new Map(directory(journal).map(x=>[x.name.toLowerCase(),{...x,opening:x.amount,war:0n,netTransfers:0n,spent:0n}]));
  for(const r of journal.receipts)for(const x of r.rows){const p=rows.get(x.name.toLowerCase());if(!p)throw Error("Missing war account.");p.war+=BigInt(x.amount);}
  const state=correctionState(journal);
  for(const x of journal.transfers){if(state.reversed.has(x.id))continue;if(x.from!=="General")rows.get(x.from.toLowerCase()).netTransfers-=BigInt(x.amount);if(x.to!=="General")rows.get(x.to.toLowerCase()).netTransfers+=BigInt(x.amount);}
  for(const {current:x} of state.reviews)if(x.release)rows.get(x.account.toLowerCase()).spent+=BigInt(x.release);
  const safe=n=>{if(n>BigInt(Number.MAX_SAFE_INTEGER)||n<BigInt(Number.MIN_SAFE_INTEGER))throw Error("Account amount exceeds safe range.");return Number(n);};
  return [...rows.values()].map(x=>{
   const total=BigInt(x.opening)+x.war+x.netTransfers-x.spent;
   if(total<0n)throw Error("Named account spending exceeds available earmarks.");
   return {...x,war:safe(x.war),netTransfers:safe(x.netTransfers),spent:safe(x.spent),amount:safe(total)};
  });
 }
 function readAllocation(storage,s,cash=null){
  const rows=accountBalances(readJournal(storage,s)),a=earmarks(cash,rows);
  return {...a,rows};
 }
 function transferAudit(storage,s){return readJournal(storage,s).transfers;}
 function saveTransfer(storage,s,input,cash){
  const q=transferRecord(input),journal=readJournal(storage,s),old=journal.transfers.find(x=>x.id===q.id);
  if(old){if(JSON.stringify(old)===JSON.stringify(q))return "applied";throw Error("Transfer ID conflict.");}
  if(!Number.isSafeInteger(cash)||cash<0)throw Error("Complete verified balance observation required.");
  if(journal.transfers.length>=2000)throw Error("Local transfer capacity reached; nothing removed.");
  const before=combinedEarmarks(journal,[],cash),byName=new Map(before.rows.map(x=>[x.name.toLowerCase(),x.amount]));
  const from=q.from==="General"?before.general:byName.get(q.from.toLowerCase());
  if(from===undefined||q.to!=="General"&&!byName.has(q.to.toLowerCase()))throw Error("Select existing faction accounts.");
  if(from<q.amount)throw Error("Transfer exceeds source balance.");
  const next={...journal,transfers:[...journal.transfers,q]};combinedEarmarks(next,[],cash);writeJournal(storage,s,next);return "applied";
 }
 function combinedEarmarks(journal,manual=[],cash=null){
  const rows=new Map(earmarks(null,manual).rows.map(x=>[x.name.toLowerCase(),x]));
  for(const x of accountBalances(journal)){
   const k=x.name.toLowerCase(),p=rows.get(k);rows.set(k,{name:p?.name??x.name,amount:sum([{amount:p?.amount??0},x],v=>v.amount)});
  }
  return earmarks(cash,[...rows.values()]);
 }
 function saveAccountEvent(storage,s,event,cash=null){
  const x=accountEvent(event),journal=readJournal(storage,s),k=x.name.toLowerCase(),prior=directory(journal).find(a=>a.name.toLowerCase()===k);
  if(x.kind==="create"&&(prior||journal.accountEvents.some(a=>a.name.toLowerCase()===k)))throw Error("Account name already exists or was retired.");
  if(x.kind==="remove"&&(!prior||prior.opened||prior.warHistory||prior.transferHistory||prior.expenseHistory))throw Error("Only accounts without financial history can be removed.");
  if(x.kind==="opening"&&(!prior||prior.opened))throw Error("Opening earmark already recorded or account missing.");
  if(journal.accountEvents.length>=2000)throw Error("Local account journal capacity reached.");
  const next={...journal,accountEvents:[...journal.accountEvents,x]};accountBalances(next);
  if(x.kind==="opening"){
   if(!Number.isSafeInteger(cash)||cash<0)throw Error("Complete verified balance observation required.");
   combinedEarmarks(next,[],cash);
  }
  writeJournal(storage,s,next);return directory(next);
 }
 function readWarEarmarks(storage,s){return readJournal(storage,s).receipts;}
 function readReviews(storage,s){return reviewRevisions(storage,s).map(x=>x.current);}
 function reviewRecord(x){
  if(typeof x?.key!=="string"||x.key.length>300||typeof x.text!=="string"||!x.text||x.text.length>4000||!Number.isSafeInteger(x.at)||x.at<=0||!["War payout","Fund withdrawal","Other","Player withdrawal","Player deposit","Donation"].includes(x.category)||typeof x.note!=="string"||x.note.length>500||!x.note.trim()||typeof x.account!=="string"||!x.account.trim()||x.account.length>60||!Number.isSafeInteger(x.amount)||x.amount<=0||!Number.isSafeInteger(x.reviewedAt)||x.reviewedAt<x.at||!Number.isSafeInteger(x.release)||x.release<0||x.release>x.amount)throw Error("Invalid transaction review.");
  const key=JSON.parse(x.key);if(!Array.isArray(key)||key.length!==2||!["depositFunds","giveFunds"].includes(key[0])||typeof key[1]!=="string"||!key[1]||key[1].length>120)throw Error("Invalid transaction identity.");
  if(x.release&&(x.account==="General"||["Player withdrawal","Player deposit","Donation","War payout"].includes(x.category)||x.release!==x.amount))throw Error("Invalid named account release.");
  if(["Player withdrawal","Player deposit"].includes(x.category)!==(x.account==="Player account")||["War payout","Donation"].includes(x.category)&&x.account!=="General")throw Error("Invalid funding account.");
  return {key:x.key,text:x.text,at:x.at,category:x.category,note:x.note.trim(),account:x.account,amount:x.amount,reviewedAt:x.reviewedAt,release:x.release};
 }
 function warAmounts(receipts,reviews=[]){
  const rows=new Map();
  for(const r of receipts)for(const x of receipt(r).rows){
   const k=x.name.toLowerCase(),prior=rows.get(k);
   rows.set(k,{name:prior?.name??x.name,amount:sum([{amount:prior?.amount??0},x],v=>v.amount)});
  }
  for(const x of reviews.map(reviewRecord)){if(!x.release)continue;const k=x.account.toLowerCase(),p=rows.get(k);if(!p||p.amount<x.release)throw Error("Named account spending exceeds applied earmarks.");rows.set(k,{...p,amount:p.amount-x.release});}
  return [...rows.values()];
 }
 function saveReview(storage,s,record,manual,cash){
  const q=reviewRecord(record),journal=readJournal(storage,s),prior=correctionState(journal).reviews.map(x=>x.current).find(x=>x.key===q.key||JSON.parse(x.key)[1]===JSON.parse(q.key)[1]&&x.at===q.at&&x.text===q.text);
  if(linkState(journal).used.has(observationId(q.key)))throw Error("Observation is linked; unlink it before independent classification.");
  if(prior){const exact=x=>JSON.stringify({...x,key:JSON.parse(x.key)[1],reviewedAt:0});if(exact(prior)===exact(q))return "reviewed";throw Error("Transaction already reviewed; correction requires reconciliation.");}
  if(journal.reviews.length>=2000)throw Error("Local review capacity reached.");
  const reviews=[...journal.reviews,q];
  if(q.release){
   if(!Number.isSafeInteger(cash)||cash<0)throw Error("Complete balance observation required for named account spending.");
   // Actual observed cash already includes the expense. Only the earmark is released.
   combinedEarmarks({...journal,reviews},manual,cash);
  }
  writeJournal(storage,s,{...journal,reviews});return "reviewed";
 }
 // Validated portable representation. Do not migrate or write the source journal.
 function backupJournal(storage,s){
  const raw=storage.getItem(receiptKey(s));if(raw===null)return null;
  const v=JSON.parse(raw),j=readJournal(storage,s);
  // Preserve the original schema version while excluding unrecognized fields.
  return {version:v.version,owner:s.owner,faction:s.faction,receipts:j.receipts,reviews:j.reviews,...(v.version>=2?{accountEvents:j.accountEvents}:{}),...(v.version>=3?{transfers:j.transfers}:{}),...(v.version>=4?{corrections:j.corrections}:{}),...(v.version>=5?{links:j.links}:{})};
 }
 function writeJournal(storage,s,journal){
  const {links=[],...rest}=journal;
  const raw=JSON.stringify({version:links.length?5:4,owner:s.owner,faction:s.faction,...rest,...(links.length?{links}:{})});
  if(raw.length>1048576)throw Error("Local earmark/review capacity reached; nothing removed.");
  storage.setItem(receiptKey(s),raw);
 }
 function warReceiptState(receipts,quote){
  const q=receipt(quote),old=receipts.find(x=>x.warId===q.warId);
  if(!old)return "new";
  // Re-saving identical rules does not authorize a second credit.
  const exact=x=>JSON.stringify([x.end,x.pool,x.rows.map(r=>[r.name.toLowerCase(),r.amount])]);
  return exact(old)===exact(q)?"applied":"conflict";
 }
 function saveWarEarmark(storage,s,quote,manual=[],cash=null){
  const q=receipt(quote),journal=readJournal(storage,s),old=journal.receipts,state=warReceiptState(old,q);
  if(state==="applied")return state;
  if(state==="conflict")throw Error("War already applied with different amounts; reconcile the existing local draft first.");
  if(!q.rows.length)throw Error("No positive named allocations to apply.");
  const receipts=[...old,q];
  if(receipts.length>1000)throw Error("Local war earmark capacity reached; nothing removed.");
  const next={...journal,receipts};combinedEarmarks(next,manual,cash);writeJournal(storage,s,next);
  return "applied";
 }
 return {balances,earmarks,parseMoney,newAccountName,balanceRecord,restoreBalance,chooseBalance,sortPlayers,readWarEarmarks,readReviews,warAmounts,warReceiptState,saveWarEarmark,saveReview,readAccounts,accountAudit,saveAccountEvent,readAllocation,transferAudit,saveTransfer,reviewRevisions,correctionAudit,saveCorrection,linkedWithdrawals,linkedWithdrawalAudit,saveLinkedWithdrawal,backupJournal};
})();
if(typeof module!=="undefined")module.exports=tornFactionLedgerModel;
