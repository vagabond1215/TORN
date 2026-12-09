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
 return {transaction,headCoverage,latestTotals,reviewKey,reviewOptions,reviewEffect,unmarked};
})();
if(typeof module!=="undefined")module.exports=tornFactionMoneyHistory;
