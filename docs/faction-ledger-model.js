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
 return {balances,earmarks,parseMoney,newAccountName,balanceRecord,restoreBalance,chooseBalance,sortPlayers};
})();
if(typeof module!=="undefined")module.exports=tornFactionLedgerModel;
