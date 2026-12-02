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
  if(snapshot.missing)throw Error("Incomplete balance snapshot; previous observation retained.");
  const b=payload.balance;
  return {version:1,owner:scope.owner,faction:scope.faction,at,payload:{balance:{faction:{money:b.faction.money,points:b.faction.points},members:b.members.map(x=>({id:x.id,username:x.username,money:x.money,points:x.points}))}}};
 }
 function restoreBalance(record,scope,roster,now=Date.now()){
  if(record?.version!==1||record.owner!==scope?.owner||record.faction!==scope?.faction||!Number.isSafeInteger(record.at)||record.at<=0||record.at>now)return null;
  try{return {snapshot:balances(record.payload,roster),at:record.at,record};}catch{return null;}
 }
 function chooseBalance(old,next,scope,roster,now=Date.now()){
  const incoming=restoreBalance(next,scope,roster,now);
  if(!incoming||incoming.snapshot.missing)throw Error("Incomplete or invalid balance archive update.");
  const prior=restoreBalance(old,scope,roster,now);
  return prior&&prior.at>=incoming.at?old:next;
 }
 return {balances,earmarks,parseMoney,newAccountName,balanceRecord,restoreBalance,chooseBalance};
})();
if(typeof module!=="undefined")module.exports=tornFactionLedgerModel;
