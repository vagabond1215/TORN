"use strict";
// Read-only classification; unresolved effects remain visible rather than booked.
const tornFactionMoneyHistory=(()=>{
 const dollars=s=>{const n=Number(s.replaceAll(",",""));return Number.isSafeInteger(n)?n:null;};
 function transaction(row){
  const t=String(row.text??"").replace(/\s+/g," ").trim();
  let x=t.match(/^(.+?) (increased|decreased) (.+?)['’]s(?: (.+?))? money balance by \$([\d,]+) from (-?\$[\d,]+|\$-?[\d,]+) to (-?\$[\d,]+|\$-?[\d,]+)(?: as (.+?))?\.?$/i);
  if(x){
   const amount=dollars(x[5]),before=dollars(x[6].replace("$","")),after=dollars(x[7].replace("$","")),sign=x[2].toLowerCase()==="increased"?1:-1;
   if(amount!==null&&before!==null&&after!==null&&BigInt(after)-BigInt(before)===BigInt(sign)*BigInt(amount)){
    const detail=x[8]??"";
    // Only explicit crime-share wording identifies an OC payout; bare adjustments
    // can be transfers, corrections or other management actions.
    const oc=sign===1&&/^their \d+(?:\.\d+)?% cut for their role as .+? in the faction['’]s .+? scenario(?:\s*\[view\])?\.?$/i.test(detail);
    return {...row,kind:oc?"OC payout":"Balance adjustment",category:oc?"OC payout":/^war payout\.?$/i.test(detail)&&sign===1?"War payout":null,account:oc||/^war payout\.?$/i.test(detail)&&sign===1?"General":null,cashDelta:0,member:x[3],actor:x[1],amount,memberDelta:sign*amount,factionDelta:-sign*amount,before,after,detail};
   }
  }
  x=t.match(/^(.+?) was given \$([\d,]+) by (.+?)[.!]?$/i);
  if(x&&dollars(x[2])!==null)return {...row,kind:"Money given / withdrawal",member:x[1],actor:x[3],amount:dollars(x[2]),memberDelta:null,cashDelta:-dollars(x[2]),factionDelta:null,before:null,after:null};
  x=t.match(/^(.+?) deposited \$([\d,]+)(.*?)$/i);
  if(x&&dollars(x[2])!==null){
   const donation=/\b(?:as a donation|as donation)\b/i.test(x[3]);
   return {...row,kind:donation?"Donation":"Deposit",member:x[1],actor:x[1],amount:dollars(x[2]),memberDelta:!donation&&!x[3].trim()?dollars(x[2]):null,cashDelta:dollars(x[2]),memberDeltaSource:!donation&&!x[3].trim()?"deposit rule":null,factionDelta:donation?dollars(x[2]):!x[3].trim()?0:null,category:donation?"Donation":!x[3].trim()?"Player deposit":null,account:donation?"General":null,before:null,after:null};
  }
  x=t.match(/^(.+?) successfully completed .+? receiving \$([\d,]+) which has been deposited into the faction vault\b/i);
  if(x&&dollars(x[2])!==null)return {...row,kind:"OC income",category:"OC income",account:"General",member:"",actor:x[1],amount:dollars(x[2]),memberDelta:0,cashDelta:dollars(x[2]),factionDelta:dollars(x[2]),before:null,after:null};
  return {...row,kind:"Unclassified / review",member:"",actor:"",amount:null,memberDelta:null,factionDelta:null,before:null,after:null};
 }
 // A successful descending head page proves coverage only to its oldest row
 // (strictly after that second), unless the API explicitly reports no next page.
 function headCoverage(payload,rows,through){
  if(!Number.isSafeInteger(through)||through<=0||!Array.isArray(rows)||rows.length>100||!Array.isArray(payload?.news)||payload.news.length!==rows.length||rows.some(x=>!Number.isSafeInteger(x.at)||x.at<=0))return null;
  if(rows.some((x,i)=>i>0&&x.at>rows[i-1].at))return null;
  const complete=rows.length<100&&payload._metadata?.links?.next===null;
  if(!rows.length&&!complete)return null;
  const from=complete?0:rows.at(-1).at;
  if(from>=through)return null;
  return {from,through};
 }
 // Display-only join. Never change reported after, delta, or accounting values.
 function latestTotals(rows,members,coverage,now=Date.now()){
  if(!Array.isArray(rows)||!Array.isArray(members))return rows;
  const key=x=>String(x??"").trim().toLowerCase(),names=new Map(),byName=new Map();
  for(const b of members){const k=key(b.name);if(k)names.set(k,[...(names.get(k)??[]),b]);}
  let latestUnknown=0;
  for(const r of rows){
   if(!Number.isSafeInteger(r.at)||r.kind==="OC income")continue;
   const k=key(r.member);
   if(!k){latestUnknown=Math.max(latestUnknown,r.at);continue;}
   const p=byName.get(k);
   if(!p||r.at>p.at)byName.set(k,{at:r.at,count:1});
   else if(r.at===p.at)p.count++;
  }
  const covers=(at,observed)=>["depositFunds","giveFunds"].every(s=>{
   const c=coverage?.[s];return Number.isSafeInteger(c?.from)&&c.from>=0&&Number.isSafeInteger(c?.through)&&c.through<=now&&c.from<at&&c.through>=observed;
  });
  return rows.map(r=>{
   if(r.after!=null||!["Deposit","Money given / withdrawal"].includes(r.kind)||!Number.isSafeInteger(r.amount)||r.amount<0||!Number.isSafeInteger(r.at))return r;
   const k=key(r.member),found=names.get(k),latest=byName.get(k);
   if(found?.length!==1||latest?.at!==r.at||latest.count!==1||latestUnknown>=r.at)return r;
   const b=found[0],observed=b.observedAt;
   if(b.retained||b.current!==true||!Number.isSafeInteger(b.money)||!Number.isSafeInteger(observed)||observed>now||observed-r.at<1000||!covers(r.at,observed))return r;
   return {...r,displayAfter:b.money,displayAfterAt:observed,displayAfterSource:"latest balance snapshot"};
  });
 }
 // Stable API identity only; reconciled Companion rows can reference their API ID.
 function reviewKey(row){
  const source=row?.apiSource??row?.source;
  if(!["depositFunds","giveFunds"].includes(source)||typeof row.id!=="string"||!row.id||row.id.length>120||!Number.isSafeInteger(row.at)||row.at<=0||typeof row.text!=="string"||row.text.length>4000)return null;
  return JSON.stringify([source,row.id]);
 }
 function reviewOptions(row){
  if(!reviewKey(row)||!Number.isSafeInteger(row.amount)||row.amount<=0)return [];
  if(row.category==="War payout")return ["War payout"];
  if(row.kind==="Donation")return ["Donation"];
  if(row.kind==="Deposit")return ["Player deposit","Donation","Other"];
  if(row.kind==="Balance adjustment")return row.memberDelta>0?["War payout","Fund withdrawal","Other"]:["Other"];
  if(row.kind==="Money given / withdrawal")return ["Player withdrawal","Fund withdrawal","Other"];
  return [];
 }
 function reviewEffect(row,category){
  if(!reviewOptions(row).includes(category))throw Error("Category is not valid for this observation.");
  if(row.kind==="Deposit"||row.kind==="Donation")return {memberDelta:category==="Player deposit"?row.amount:category==="Donation"?0:null,cashDelta:row.amount,factionDelta:category==="Player deposit"?0:category==="Donation"?row.amount:null,memberDeltaSource:"reviewed deposit"};
  if(row.kind==="Balance adjustment")return {memberDelta:row.memberDelta,cashDelta:0,factionDelta:row.factionDelta};
  if(category==="Player withdrawal")return {memberDelta:-row.amount,cashDelta:-row.amount,factionDelta:0,memberDeltaSource:"reviewed withdrawal"};
  // A cash payment alone cannot establish whether a member balance also changed.
  // Reviewer must explicitly identify an independent faction-funded withdrawal.
  return {memberDelta:category==="Fund withdrawal"?0:null,cashDelta:-row.amount,factionDelta:category==="Fund withdrawal"?-row.amount:null};
 }
 // Include ordinary deposits even when their net faction effect is zero.
 // "Unmarked" means no reviewed classification, except explicit OC/war evidence.
 function unmarked(rows,reviews){
  return rows.filter(row=>{
   if(["OC income","OC payout","War payout"].includes(row.category))return false;
   const key=reviewKey(row);
   const found=key&&reviews.some(r=>r.at===row.at&&r.text===row.text&&(r.key===key||JSON.parse(r.key)[1]===JSON.parse(key)[1])&&reviewOptions(row).includes(r.category));
   return !found;
  });
 }
 // Read-only matching. Equal amounts and nearby timestamps are candidates, never proof.
 // Credit + cash is not a debit/cash pair; the player may have withdrawn older funds.
 function withdrawalCandidates(rows,members=[],coverage={},reviews=[],now=Date.now()){
  if(!Array.isArray(rows)||!Array.isArray(members)||!Array.isArray(reviews)||!Number.isSafeInteger(now))throw Error("Invalid reconciliation input.");
  const windowMs=60000,normalize=v=>String(v??"").trim().toLowerCase(),keyCounts=new Map(),idCounts=new Map(),groups=new Map(),names=new Map(),unknownTimes=[];
  const validTime=x=>Number.isSafeInteger(x.at)&&x.at>0&&x.at<=now;
  const stable=x=>{const k=reviewKey(x);return k&&keyCounts.get(k)===1&&idCounts.get(JSON.parse(k)[1])===1?k:null;};
  for(const b of members){const k=normalize(b.name);if(k)names.set(k,[...(names.get(k)??[]),b]);}
  for(const x of rows){
   const k=reviewKey(x);if(k){keyCounts.set(k,(keyCounts.get(k)??0)+1);const id=JSON.parse(k)[1];idCounts.set(id,(idCounts.get(id)??0)+1);}
   if(!validTime(x))continue;
   const member=normalize(x.member);
   if(!member&&x.kind!=="OC income")unknownTimes.push(x.at);
   if(member){if(!groups.has(member))groups.set(member,[]);groups.get(member).push(x);}
  }
  const out=[],unmatched=[];
  const isDebit=x=>x.kind==="Balance adjustment"&&Number.isSafeInteger(x.amount)&&x.amount>0&&x.memberDelta===-x.amount&&x.cashDelta===0;
  const isCash=x=>x.kind==="Money given / withdrawal"&&Number.isSafeInteger(x.amount)&&x.amount>0&&x.cashDelta===-x.amount;
  const covers=(lo,hi)=>["depositFunds","giveFunds"].every(s=>{const c=coverage?.[s];return Number.isSafeInteger(c?.from)&&c.from>=0&&Number.isSafeInteger(c?.through)&&c.from<lo&&c.through>=hi&&c.through<=now;});
  const reviewFor=x=>{const k=reviewKey(x);return k?reviews.find(r=>r.at===x.at&&r.text===x.text&&(r.key===k||JSON.parse(r.key)[1]===JSON.parse(k)[1]))??null:null;};
  for(const cash of rows.filter(isCash)){
   if(!validTime(cash)||!normalize(cash.member)){unmatched.push({cash,reason:"Missing or invalid observation time/member"});continue;}
   const member=normalize(cash.member),near=(groups.get(member)??[]).filter(x=>Math.abs(x.at-cash.at)<=windowMs),debits=near.filter(x=>isDebit(x)&&x.amount===cash.amount);
   if(!debits.length){unmatched.push({cash,reason:"No nearby equal balance decrease"});continue;}
   if(debits.length!==1){out.push({cash,debit:null,status:"ambiguous",reasons:["Multiple possible balance decreases"],effect:null,review:reviewFor(cash)});continue;}
   const debit=debits[0],lo=Math.min(cash.at,debit.at),hi=Math.max(cash.at,debit.at),reasons=[];
   const ck=stable(cash),dk=stable(debit);
   if(!ck||!dk||ck===dk)reasons.push("Missing or duplicate stable observation identity");
   if(!normalize(cash.actor)||normalize(cash.actor)!==normalize(debit.actor))reasons.push("Different or unknown actor");
   const found=names.get(member)??[];
   if(found.length!==1||found[0].current!==true||!Number.isSafeInteger(found[0].id)||found[0].id<=0)reasons.push("Member identity not uniquely established by current roster");
   // Rival cash legs for this debit, or other same-member records within the
   // matching window, make attribution uncertain even when the amount agrees.
   const group=groups.get(member)??[],rivals=group.filter(x=>isCash(x)&&x.amount===debit.amount&&Math.abs(x.at-debit.at)<=windowMs);
   if(rivals.length!==1||near.some(x=>x!==cash&&x!==debit)||group.some(x=>x!==cash&&x!==debit&&Math.abs(x.at-debit.at)<=windowMs))reasons.push("Competing nearby member observations");
   if(unknownTimes.some(at=>at>=lo-windowMs&&at<=hi+windowMs))reasons.push("Nearby unclassified observation");
   const covered=covers(Math.max(1,lo-windowMs),hi+windowMs);
   if(!covered)reasons.push("Both funds sources lack complete coverage of matching window");
   const review=reviewFor(cash),debitReview=reviewFor(debit);
   if(review)reasons.push("Existing cash classification: "+review.category+"; review for possible duplicate attribution");
   if(debitReview)reasons.push("Existing balance-decrease classification: "+debitReview.category);
   // Effects are hypothetical for this pair only: never change source rows.
   const effect={cashDelta:-cash.amount,memberDelta:-cash.amount,factionDelta:0};
   out.push({cash,debit,status:reasons.length?"review":"candidate",reasons,effect,review});
  }
  out.sort((a,b)=>(b.cash.at??0)-(a.cash.at??0)||String(a.cash.id??"").localeCompare(String(b.cash.id??"")));
  return {candidates:out,unmatched,windowMs};
 }
 // Shared financial evidence policy. Raw parsing remains separate from classified effects.
 const norm=v=>String(v??"").trim().toLowerCase(),known=n=>Number.isSafeInteger(n)?n:null;
 function financialIdentity(row){
  const source=row.apiSource??row.source;
  return ["depositFunds","giveFunds","crime"].includes(source)&&typeof row.id==="string"&&row.id.length>0&&row.id.length<=120&&row.displaySource!=="Companion"?row.id:null;
 }
 function withdrawalEvidence(rows,links,now=Date.now()){
  const byId=new Map(),linked=new Map(),pending=new Set(),members=new Map(),valid=x=>Number.isSafeInteger(x.at)&&x.at>0&&x.at<=now;
  for(const row of rows){
   const id=financialIdentity(row);if(id)byId.set(id,[...(byId.get(id)??[]),row]);
   const member=norm(row.member);if(valid(row)&&member){if(!members.has(member))members.set(member,[]);members.get(member).push(row);}
  }
  const eligible=[],status=new Map();
  for(const link of links){
   const find=leg=>{const list=byId.get(JSON.parse(leg.key)[1])??[],exact=list.length===1&&valid(list[0])&&!!reviewKey(list[0])&&list[0].at===leg.at&&list[0].text===leg.text;return {list,exact};};
   const cash=find(link.cash),debit=find(link.debit),complete=cash.exact&&debit.exact;
   status.set(link.id,complete?"complete":(cash.list.length&&!cash.exact)||(debit.list.length&&!debit.exact)?"conflict":"incomplete");
   for(const [leg,role] of [[cash,"cash"],[debit,"debit"]])for(const row of leg.list){
    const linkedRole=!leg.exact?"conflict":!complete?"incomplete":role;
    linked.set(row,{linkedRole,linkedId:link.id});
   }
  }
  // Detect competing equal-amount legs across the whole retained history, before date filtering.
  for(const x of rows){
   if(!valid(x)||x.kind!=="Money given / withdrawal"||!Number.isSafeInteger(x.amount)||x.amount<=0)continue;
   for(const d of members.get(norm(x.member))??[])if(d.kind==="Balance adjustment"&&d.memberDelta===-x.amount&&Math.abs(x.at-d.at)<=60000){
    if(!linked.has(x)||!linked.has(d)||linked.get(x).linkedId!==linked.get(d).linkedId){pending.add(x);pending.add(d);}
   }
  }
  const contested=new Set([...pending].map(x=>linked.get(x)?.linkedId).filter(Boolean));
  for(const id of contested)status.set(id,"conflict");
  for(const [row,l] of linked)if(contested.has(l.linkedId)){pending.add(row);l.linkedRole="conflict";}
  for(const link of links)if(status.get(link.id)==="complete")eligible.push(link);
  return {byId,linked,pending,eligible,status};
 }
 function projectLinked(e){
  const out=new Map();
  for(const [row,l] of e.linked){
   const role=l.linkedRole,complete=role==="debit"||role==="cash",id=financialIdentity(row);
   out.set(row,{...l,cashDelta:id&&e.byId.get(id)?.length===1?known(row.cashDelta):null,memberDelta:role==="debit"?known(row.memberDelta):role==="cash"?0:null,factionDelta:complete?0:null,category:complete?"Player withdrawal":"Linked withdrawal (unresolved)",account:"Player account",kind:role==="debit"?"Confirmed linked withdrawal (balance decrease)":role==="cash"?"Linked cash evidence (vault movement)":role==="conflict"?"Linked withdrawal conflict":"Linked withdrawal (other leg unavailable)",memberDeltaSource:"linked withdrawal"});
  }
  return out;
 }
 function linkedWithdrawalRows(rows,links,now=Date.now()){return projectLinked(withdrawalEvidence(rows,links,now));}
 // A single classification projection for the Ledger and period reports.
 // Retain raw row references so display-only player balances can remain observations.
 function financialEffects(rows,reviews=[],links=[],now=Date.now()){
  const e=withdrawalEvidence(rows,links,now),linked=projectLinked(e),reviewIds=new Map(),effects=new Map();
  for(const q of reviews){const id=JSON.parse(q.key)[1];if(!reviewIds.has(id))reviewIds.set(id,[]);reviewIds.get(id).push(q);}
  for(const x of rows){
   const id=financialIdentity(x),found=reviewIds.get(id)??[],q=found.length===1&&found[0].text===x.text&&found[0].at===x.at&&found[0].amount===x.amount&&reviewOptions(x).includes(found[0].category)?found[0]:null,l=linked.get(x);
   let cashDelta=known(x.cashDelta),factionDelta=null,memberDelta=null,category=x.category??"Unclassified",account=x.account??"Unassigned",reason="",basis="Observed",memberDeltaSource=x.memberDeltaSource??null;
   if(!id||e.byId.get(id)?.length!==1||!Number.isSafeInteger(x.at)||x.at<=0||x.at>now){cashDelta=null;reason=id?"Conflicting, duplicate or invalid stable identity":"No verified API identity";category="Unresolved identity";account="Unassigned";}
   else if(l){({cashDelta,factionDelta,memberDelta,category,account,memberDeltaSource}=l);basis="Local link review";if(l.linkedRole==="conflict"||l.linkedRole==="incomplete")reason="Linked evidence incomplete, conflicting or competing";}
   else if(e.pending.has(x)){reason="Possible unconfirmed debit/cash pair";category="Unresolved withdrawal";account="Unassigned";}
   else if(q){const v=reviewEffect(x,q.category);factionDelta=known(v.factionDelta);memberDelta=known(v.memberDelta);category=q.category;account=q.account;memberDeltaSource=v.memberDeltaSource??memberDeltaSource;basis="Local classification";if(factionDelta===null)reason="Reviewed but faction effect unknown";}
   else if(["OC income","OC payout","War payout","Donation","Player deposit"].includes(x.category)){factionDelta=known(x.factionDelta);memberDelta=known(x.memberDelta);if(x.category==="Player deposit")account="Player account";if(factionDelta===null)reason="Faction effect unknown";}
   else{reason="Unclassified faction effect";category="Unclassified";account="Unassigned";}
   if(cashDelta===null&&!reason)reason="Vault effect unknown";
   effects.set(x,{id,at:x.at,text:x.text,category,account,basis,cashDelta,memberDelta,factionDelta,reason,memberDeltaSource,...(l?{linkedRole:l.linkedRole,linkedId:l.linkedId,kind:l.kind}:{})});
  }
  return {effects,linked,eligibleLinks:e.eligible,linkStatus:e.status};
 }
 return {transaction,headCoverage,latestTotals,reviewKey,reviewOptions,reviewEffect,unmarked,withdrawalCandidates,linkedWithdrawalRows,financialEffects,withdrawalEvidence};
})();
if(typeof module!=="undefined")module.exports=tornFactionMoneyHistory;
