"use strict";
// Observed balance changes, never an assertion that a particular payment occurred.
const tornWarPayoutEvidence=(()=>{
 const pos=x=>Number.isSafeInteger(x)&&x>0;
 function key(s,w){if(!pos(s?.owner)||!pos(s?.faction)||!pos(w?.id)||!pos(w?.end))throw Error("Verified completed war required.");return "torn-guide:payout-evidence:v1:"+JSON.stringify([s.owner,s.faction,w.id]);}
 function snapshot(p,at){
  if(!pos(at)||!Array.isArray(p?.balance?.members)||!p.balance.members.length||!Number.isSafeInteger(p.balance.faction?.money))throw Error("Incomplete faction balance response.");
  const seen=new Set(),rows=p.balance.members.map(x=>{if(!pos(x.id)||!Number.isSafeInteger(x.money)||seen.has(x.id))throw Error("Invalid or duplicate member balance.");seen.add(x.id);return {id:x.id,money:x.money};});
  return {at,rows};
 }
 function valid(s){return pos(s?.at)&&Array.isArray(s.rows)&&s.rows.length>0&&s.rows.every(x=>pos(x.id)&&Number.isSafeInteger(x.money))&&new Set(s.rows.map(x=>x.id)).size===s.rows.length;}
 function load(storage,s,w){
  const raw=storage.getItem(key(s,w));if(raw===null)return null;
  const r=JSON.parse(raw);
  if(r?.version!==1||r.end!==w.end||!valid(r.baseline)||r.baseline.at<w.end*1000||!["auto","manual"].includes(r.mode)||!pos(r.checked)||r.checked<r.baseline.at||!Array.isArray(r.peaks)||r.peaks.some(x=>!pos(x.id)||!Number.isSafeInteger(x.money)||!pos(x.at)||x.at<=r.baseline.at||x.at>r.checked||!r.baseline.rows.some(b=>b.id===x.id)))throw Error("Invalid stored payout evidence.");
  return r;
 }
 function save(storage,s,w,snap,mode){
  if(!pos(w?.end)||!valid(snap)||snap.at<w.end*1000||!["auto","manual","check"].includes(mode))throw Error("Valid post-war snapshot required.");
  const old=load(storage,s,w);
  if(old&&mode!=="check")return old;
  if(!old&&mode==="check")throw Error("Capture a baseline first.");
  let r;
  if(!old)r={version:1,end:w.end,mode,baseline:snap,checked:snap.at,peaks:[]};
  else{
   if(snap.at<=old.checked)return old;
   const peaks=new Map(old.peaks.map(x=>[x.id,x])),ids=new Set(old.baseline.rows.map(x=>x.id));
   for(const x of snap.rows)if(ids.has(x.id)&&(!peaks.has(x.id)||x.money>peaks.get(x.id).money))peaks.set(x.id,{...x,at:snap.at});
   r={...old,checked:snap.at,peaks:[...peaks.values()]};
  }
  storage.setItem(key(s,w),JSON.stringify(r));return r;
 }
 function match(r,id,payout){
  if(!pos(payout))return {state:"not-due"};
  const b=r?.baseline.rows.find(x=>x.id===id),p=r?.peaks.find(x=>x.id===id);
  if(!b)return {state:"unknown"};
  if(!p)return {state:"waiting"};
  const delta=BigInt(p.money)-BigInt(b.money);
  return {state:delta>=BigInt(payout)?"matched":"pending",delta:String(delta),at:p.at};
 }
 function autoCandidate(rows,now){return rows.filter(w=>pos(w.id)&&pos(w.end)&&now>=w.end*1000&&now-w.end*1000<=1800000).sort((a,b)=>b.end-a.end)[0]??null;}
 // Explicit manual attribution, separate from balance snapshots and Give attempts.
 // One owner/faction journal prevents evidence reuse between wars.
 const H=()=>typeof module!=="undefined"?require("./faction-money-history.js"):tornFactionMoneyHistory;
 const norm=x=>String(x??"").trim().toLowerCase();
 const time=x=>pos(x)&&x<=8640000000000000;
 const note=x=>{if(typeof x!=="string"||!x.trim()||x.trim().length>500)throw Error("Review reason required (maximum 500 characters).");return x.trim();};
 const uuid=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(x);
 function reviewKey(s){if(!pos(s?.owner)||!pos(s?.faction))throw Error("Verified faction scope required.");return "torn-guide:war-payout-reviews:v1:"+JSON.stringify([s.owner,s.faction]);}
 function leg(row){
  const k=H().reviewKey(row);
  if(!k||!time(row.at)||!row.text.trim())throw Error("Stable source observation required.");
  return {key:k,at:row.at,text:row.text};
 }
 function restoreLeg(x){
  if(typeof x?.key!=="string"||x.key.length>300)throw Error("Invalid payout observation.");
  const k=JSON.parse(x.key);
  if(!Array.isArray(k)||k.length!==2||JSON.stringify(k)!==x.key)throw Error("Invalid payout observation identity.");
  const row=H().transaction({source:k[0],id:k[1],at:x.at,text:x.text});
  if(JSON.stringify(leg(row))!==JSON.stringify({key:x.key,at:x.at,text:x.text}))throw Error("Invalid payout observation.");
  return row;
 }
 const idOf=x=>JSON.parse(x.key)[1];
 const slot=x=>JSON.stringify([x.warId,x.memberId]);
 function record(x){
  if(!uuid(x?.id)||!time(x.at)||!["credit","cash","revoke"].includes(x.kind))throw Error("Invalid payout review record.");
  const base={id:x.id,kind:x.kind,at:x.at,note:note(x.note)};
  if(x.kind==="revoke"){if(!uuid(x.target))throw Error("Invalid payout review correction.");return {...base,target:x.target};}
  if(!pos(x.warId)||!pos(x.end)||!time(x.end*1000)||!pos(x.memberId)||!pos(x.amount)||typeof x.member!=="string"||!x.member.trim()||x.member.length>120)throw Error("Invalid war payout attribution.");
  const common={...base,warId:x.warId,end:x.end,memberId:x.memberId,member:x.member,amount:x.amount};
  if(x.kind==="credit"){
   const row=restoreLeg(x.credit);
   if(row.category!=="War payout"||row.memberDelta!==x.amount||row.cashDelta!==0||norm(row.member)!==norm(x.member)||row.at<x.end*1000||row.at>x.at)throw Error("Explicit post-war credit of the exact amount required.");
   return {...common,credit:leg(row)};
  }
  if(!uuid(x.creditId)||!uuid(x.linkId))throw Error("Invalid cash attribution.");
  const cash=restoreLeg(x.cash),debit=restoreLeg(x.debit);
  if(cash.kind!=="Money given / withdrawal"||cash.amount!==x.amount||cash.cashDelta!==-x.amount||debit.kind!=="Balance adjustment"||debit.memberDelta!==-x.amount||norm(cash.member)!==norm(x.member)||norm(debit.member)!==norm(x.member)||norm(cash.actor)!==norm(debit.actor)||!norm(cash.actor)||Math.abs(cash.at-debit.at)>60000||idOf(x.cash)===idOf(x.debit)||Math.max(cash.at,debit.at)>x.at)throw Error("Invalid linked cash evidence.");
  return {...common,creditId:x.creditId,linkId:x.linkId,cash:leg(cash),debit:leg(debit)};
 }
 function project(records){
  const all=new Map(),active=new Map(),credits=new Map(),cash=new Map(),used=new Set(),revoked=new Map();
  for(const x of records){
   if(all.has(x.id))throw Error("Duplicate payout review ID.");all.set(x.id,x);
   if(x.kind==="revoke"){
    const target=active.get(x.target);if(!target||x.at<target.at)throw Error("Missing or already corrected payout review.");
    if(target.kind==="credit"&&cash.has(slot(target)))throw Error("Correct cash attribution before credit.");
    active.delete(target.id);revoked.set(target.id,x);
    if(target.kind==="credit"){credits.delete(slot(target));used.delete(idOf(target.credit));}
    else{cash.delete(slot(target));used.delete(idOf(target.cash));used.delete(idOf(target.debit));}
    continue;
   }
   const k=slot(x),ids=x.kind==="credit"?[idOf(x.credit)]:[idOf(x.cash),idOf(x.debit)];
   if(ids.some(id=>used.has(id)))throw Error("Payout evidence already attributed.");
   if(x.kind==="credit"){if(credits.has(k))throw Error("War member already has an attributed credit.");credits.set(k,x);}
   else{
    const c=credits.get(k);
    if(cash.has(k)||!c||c.id!==x.creditId||c.amount!==x.amount||c.end!==x.end||norm(c.member)!==norm(x.member)||Math.min(x.cash.at,x.debit.at)<c.credit.at||x.at<c.at)throw Error("Cash attribution requires an active matching prior credit.");
    cash.set(k,x);
   }
   ids.forEach(id=>used.add(id));active.set(x.id,x);
  }
  return {credits,cash,used,active,revoked};
 }
 function reviews(storage,s){
  const raw=storage.getItem(reviewKey(s));if(raw===null)return [];
  if(typeof raw!=="string"||raw.length>1048576)throw Error("Payout review journal exceeds limit.");
  const v=JSON.parse(raw);
  if(v?.version!==1||v.owner!==s.owner||v.faction!==s.faction||!Array.isArray(v.records)||v.records.length>2000)throw Error("Invalid payout review journal.");
  const rows=v.records.map(record);project(rows);return rows;
 }
 function writeReview(storage,s,rows){const raw=JSON.stringify({version:1,owner:s.owner,faction:s.faction,records:rows});if(rows.length>2000||raw.length>1048576)throw Error("Payout review capacity reached; nothing removed.");storage.setItem(reviewKey(s),raw);}
 const sameLeg=(a,b)=>idOf(a)===idOf(b)&&a.at===b.at&&a.text===b.text;
 function exactRows(rows){
  const map=new Map();
  for(const raw of rows){const k=H().reviewKey(raw);if(!k)continue;const id=JSON.parse(k)[1],row=restoreLeg(leg(raw));if(!map.has(id))map.set(id,[]);map.get(id).push(row);}
  return map;
 }
 function candidates(storage,s,w,member,amount,rows,links,roster,now=Date.now()){
  if(!pos(w?.id)||w.local||!pos(w.end)||!pos(member?.id)||!norm(member.name)||!pos(amount)||!time(now)||w.end*1000>now)throw Error("Verified completed war and positive payout required.");
  const names=roster.filter(x=>norm(x.name)===norm(member.name));
  if(names.length!==1||names[0].id!==member.id)throw Error("Member identity is not unique in the current roster.");
  const state=project(reviews(storage,s)),k=slot({warId:w.id,memberId:member.id}),credit=state.credits.get(k),cash=state.cash.get(k),byId=exactRows(rows);
  const pool=[...byId.values()].filter(x=>x.length===1).map(x=>x[0]);
  const relevant=x=>x.category==="War payout"&&x.cashDelta===0&&norm(x.member)===norm(member.name)&&x.at>=w.end*1000&&x.at<=now;
  const possible=pool.filter(relevant),credits=credit?[]:possible.filter(x=>x.memberDelta===amount&&!state.used.has(idOf(leg(x)))).map(leg);
  const diagnostics={otherAmounts:possible.filter(x=>x.memberDelta!==amount).map(x=>({amount:x.memberDelta,...leg(x)})),alreadyAttributed:possible.filter(x=>state.used.has(idOf(leg(x)))).length,conflictingIdentities:[...byId.values()].filter(list=>list.length>1&&list.some(relevant)).length};
  const eligible=H().withdrawalEvidence(rows.map(H().transaction),links,now).eligible;
  const withdrawals=!credit||cash||credit.amount!==amount||credit.end!==w.end?[]:eligible.filter(x=>x.memberId===member.id&&norm(x.member)===norm(member.name)&&x.amount===amount&&Math.min(x.cash.at,x.debit.at)>=credit.credit.at&&Math.max(x.cash.at,x.debit.at)<=now&&![x.cash,x.debit].some(l=>state.used.has(idOf(l))));
  return {credits,withdrawals,diagnostics};
 }
 function saveReview(storage,s,input,w,member,amount,rows,links,roster,now=Date.now()){
  const q=record(input),old=reviews(storage,s),prior=old.find(x=>x.id===q.id);
  if(prior){if(JSON.stringify(prior)===JSON.stringify(q))return "saved";throw Error("Payout review ID conflict.");}
  if(q.at>now)throw Error("Invalid payout review time.");
  if(q.kind!=="revoke"){
   if(q.warId!==w?.id||q.end!==w.end||q.memberId!==member?.id||norm(q.member)!==norm(member.name)||q.amount!==amount)throw Error("War, recipient or payout changed.");
   const c=candidates(storage,s,w,member,amount,rows,links,roster,now);
   if(q.kind==="credit"?!c.credits.some(x=>sameLeg(x,q.credit)):!c.withdrawals.some(x=>x.id===q.linkId&&sameLeg(x.cash,q.cash)&&sameLeg(x.debit,q.debit)))throw Error("Evidence changed, is ambiguous or already attributed.");
  }
  const next=[...old,q];project(next);writeReview(storage,s,next);return "saved";
 }
 function reviewStatus(storage,s,w,id,amount,links){
  const state=project(reviews(storage,s)),k=slot({warId:w.id,memberId:id}),credit=state.credits.get(k)??null,cash=state.cash.get(k)??null;
  if(!credit)return {state:"unreviewed",credit:null,cash:null};
  if(credit.amount!==amount||credit.end!==w.end)return {state:"discrepancy",credit,cash};
  if(cash&&!links.some(x=>x.id===cash.linkId&&x.memberId===id&&x.amount===cash.amount&&sameLeg(x.cash,cash.cash)&&sameLeg(x.debit,cash.debit)))return {state:"cash-conflict",credit,cash};
  return {state:cash?"cash-reviewed":"credit-reviewed",credit,cash};
 }
 return {key,snapshot,load,save,match,autoCandidate,reviews,candidates,saveReview,reviewStatus};
})();
if(typeof module!=="undefined")module.exports=tornWarPayoutEvidence;
