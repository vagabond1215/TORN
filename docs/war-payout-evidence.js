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
 return {key,snapshot,load,save,match,autoCandidate};
})();
if(typeof module!=="undefined")module.exports=tornWarPayoutEvidence;
