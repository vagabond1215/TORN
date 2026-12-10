"use strict";
// Dedicated, encrypted, owner/faction-scoped financial recovery. No API credentials.
const tornFactionFinancialBackup=(()=>{
 const deps=()=>typeof module!=="undefined"?{M:require("./faction-ledger-model.js"),E:require("./war-payout-evidence.js"),S:require("./war-sale-store.js")}:{M:tornFactionLedgerModel,E:tornWarPayoutEvidence,S:tornWarSaleStore};
 const format="torn-guide-faction-financial-backup",iterations=600000,maxFile=24000000,maxPlain=17000000;
 const sources=["depositFunds","giveFunds","crime"],positive=x=>Number.isSafeInteger(x)&&x>0,time=x=>Number.isSafeInteger(x)&&x>=0&&x<=8640000000000000;
 const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x),exact=(x,fields)=>plain(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function scope(s){if(!positive(s?.owner)||!positive(s?.faction))throw Error("Verified faction scope required.");return [s.owner,s.faction];}
 const prefix={ledger:"torn-guide:war-earmarks:v1:",payouts:"torn-guide:war-payout-reviews:v1:",sale:"torn-guide:war-sale:v1:",aliases:"torn-guide:war-sale-aliases:v1:",baseline:"torn-guide:payout-evidence:v1:"};
 const warId=x=>typeof x==="string"&&/^(?:[1-9]\d*|log:[1-9]\d*:(?:[1-9]\d*|open))$/.test(x)&&x.length<=100;
 function key(s,type,id=null){
  const parts=scope(s);if(!Object.hasOwn(prefix,type))throw Error("Unsupported financial backup record.");
  if(type==="sale"){if(!warId(id))throw Error("Invalid sale war ID.");parts.push(id);}
  else if(type==="baseline"){if(!positive(id))throw Error("Invalid baseline war ID.");parts.push(id);}
  else if(id!==null)throw Error("Unexpected record ID.");
  return prefix[type]+JSON.stringify(parts);
 }
 const temp=(k,value)=>({getItem:x=>x===k?JSON.stringify(value):null});
 function record(s,x){
  if(!exact(x,["type","id","value"]))throw Error("Invalid financial backup record.");
  const k=key(s,x.type,x.id),v=x.value,{M,E,S}=deps();let value;
  if(x.type==="ledger")value=M.backupJournal(temp(k,v),s);
  else if(x.type==="payouts"){
   const records=E.reviews(temp(k,v),s);value={version:1,owner:s.owner,faction:s.faction,records};
  }else if(x.type==="sale")value=S.decode(JSON.stringify(v));
  else if(x.type==="aliases"){
   if(!Array.isArray(v)||v.length>2000)throw Error("Invalid war aliases.");
   const seen=new Set();value=v.map(a=>{if(!Array.isArray(a)||a.length!==2||!warId(a[0])||!a[0].startsWith("log:")||!warId(a[1])||a[1].startsWith("log:")||seen.has(a[0]))throw Error("Invalid or duplicate war alias.");seen.add(a[0]);return a.slice();});
  }else{
   if(!positive(v?.end))throw Error("Invalid payout baseline.");
   const r=E.load(temp(k,v),s,{id:x.id,end:v.end});
   if(!r||r.peaks.length>5000||r.baseline.rows.length>5000||new Set(r.peaks.map(y=>y.id)).size!==r.peaks.length)throw Error("Invalid payout baseline.");
   value={version:1,end:r.end,mode:r.mode,baseline:{at:r.baseline.at,rows:r.baseline.rows.map(y=>({id:y.id,money:y.money}))},checked:r.checked,peaks:r.peaks.map(y=>({id:y.id,money:y.money,at:y.at}))};
  }
  if(value===null)throw Error("Missing financial backup value.");
  return {type:x.type,id:x.id,value};
 }
 function localRecords(storage,s){
  scope(s);const out=[];
  for(let i=0;i<storage.length;i++){
   const k=storage.key(i);if(typeof k!=="string")continue;
   for(const type of Object.keys(prefix)){
    if(!k.startsWith(prefix[type]))continue;
    let parts;try{parts=JSON.parse(k.slice(prefix[type].length));}catch{continue;}
    if(!Array.isArray(parts)||parts[0]!==s.owner||parts[1]!==s.faction)continue;
    const id=type==="sale"||type==="baseline"?parts[2]:null;
    if(key(s,type,id)!==k)throw Error("Invalid scoped financial storage key.");
    const raw=storage.getItem(k);if(raw===null)throw Error("Financial storage changed during capture.");
    out.push(record(s,{type,id,value:JSON.parse(raw)}));
   }
  }
  if(out.length>4000)throw Error("Too many financial backup records.");
  return out.sort((a,b)=>key(s,a.type,a.id).localeCompare(key(s,b.type,b.id)));
 }
 function newsRecord(source,v,now=Date.now()){
  if(!sources.includes(source)||!plain(v)||v.version!==1||!time(v.at)||v.at>now||!Array.isArray(v.rows)||v.rows.length>100000)throw Error("Invalid retained funds archive.");
  const ids=new Set(),rows=v.rows.map(x=>{
   if(!plain(x)||typeof x.id!=="string"||!x.id||x.id.length>120||!positive(x.at)||!time(x.at)||x.at>now||typeof x.text!=="string"||!x.text.trim()||x.text.length>4000||x.source!==source)throw Error("Invalid retained funds observation.");
   const sig=JSON.stringify([x.id,x.at,x.text]);if(ids.has(sig))throw Error("Duplicate retained observation.");ids.add(sig);
   return {id:x.id,at:x.at,text:x.text,source};
  }).sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id)||a.text.localeCompare(b.text));
  let head=null;if(v.head!==undefined&&v.head!==null){const h=v.head;if(!time(h.from)||!time(h.through)||h.through<=h.from||h.through>v.at)throw Error("Invalid retained coverage.");head={from:h.from,through:h.through};}
  return {version:1,at:v.at,rows,...(head?{head}:{})};
 }
 function archive(s,local,news,now=Date.now()){
  scope(s);if(!time(now)||!Array.isArray(local)||local.length>4000||!plain(news)||Object.keys(news).some(k=>!sources.includes(k)))throw Error("Invalid financial backup archive.");
  const keys=new Set(),records=local.map(x=>{const y=record(s,x),k=key(s,y.type,y.id);if(keys.has(k))throw Error("Duplicate financial backup record.");keys.add(k);return y;}).sort((a,b)=>key(s,a.type,a.id).localeCompare(key(s,b.type,b.id)));
  const retained={};for(const source of sources)if(news[source]!=null)retained[source]=newsRecord(source,news[source],now);
  return {format,version:1,owner:s.owner,faction:s.faction,createdAt:now,local:records,news:retained};
 }
 function validate(s,a,now=Date.now()){
  scope(s);if(!exact(a,["format","version","owner","faction","createdAt","local","news"])||a.format!==format||a.version!==1||a.owner!==s.owner||a.faction!==s.faction||!time(a.createdAt)||a.createdAt>now)throw Error("Backup format or owner/faction mismatch.");
  const v=archive(s,a.local,a.news,a.createdAt);
  // Reject extra/unrecognized fields rather than accepting a hidden payload.
  if(!same(v,a))throw Error("Backup records are not in canonical financial format.");
  return v;
 }
 function localPlan(storage,s,a){
  const incoming=new Map(a.local.map(x=>[key(s,x.type,x.id),x])),current=new Map(localRecords(storage,s).map(x=>[key(s,x.type,x.id),x])),rows=[];
  for(const [k,x] of incoming){const old=current.get(k);rows.push({key:k,type:x.type,id:x.id,state:!old?"missing":same(old,x)?"identical":"conflict",record:x});}
  for(const [k,x] of current)if(!incoming.has(k))rows.push({key:k,type:x.type,id:x.id,state:"local-only"});
  const blocked=rows.some(x=>["conflict","local-only"].includes(x.state));
  return {rows,blocked,missing:rows.filter(x=>x.state==="missing").length};
 }
 const signature=p=>JSON.stringify(p.rows.map(x=>[x.key,x.state,x.record??null]));
 function restoreLocal(storage,s,a,expected,isCurrent){
  validate(s,a);if(!isCurrent())throw Error("Faction scope changed.");
  const p=localPlan(storage,s,a);if(p.blocked||signature(p)!==expected)throw Error("Local financial records changed or conflict; preview again.");
  const written=[];
  // Add missing values only, journal last; resume an interrupted restore with the same file.
  const order={sale:0,aliases:1,baseline:2,ledger:3,payouts:4};
  try{for(const x of p.rows.filter(x=>x.state==="missing").sort((a,b)=>order[a.type]-order[b.type])){
   if(!isCurrent()||storage.getItem(x.key)!==null)throw Error("Destination or faction scope changed.");
   const raw=JSON.stringify(x.record.value);storage.setItem(x.key,raw);written.push([x.key,raw]);
  }}catch(e){
   let incomplete=false;for(const [k,raw] of written.reverse())try{if(storage.getItem(k)===raw)storage.removeItem(k);else incomplete=true;}catch{incomplete=true;}
   if(incomplete)throw Error("Restore interrupted; some additions remain. Keep the backup and preview again. No existing values were overwritten.");
   throw e;
  }
  return written.length;
 }
 function newsPlan(current,incoming,now=Date.now()){
  const next={},summary=[],identities=new Map();let conflict=false;
  for(const source of sources){
   const old=current[source]==null?null:newsRecord(source,current[source],now),add=incoming[source]==null?null:newsRecord(source,incoming[source],now);
   const rows=new Map(),sig=x=>JSON.stringify([x.at,x.text]);let added=0,duplicates=0;
   for(const x of [...(old?.rows??[]),...(add?.rows??[])]){
    const k=x.id,value=sig(x);if(identities.has(k)&&identities.get(k)!==value)conflict=true;else identities.set(k,value);
    if(rows.has(k)&&sig(rows.get(k))!==value)conflict=true;
    if(!rows.has(k))rows.set(k,x);
   }
   const prior=new Set((old?.rows??[]).map(x=>x.id));
   for(const x of add?.rows??[]){if(prior.has(x.id))duplicates++;else added++;}
   if(added)next[source]=newsRecord(source,{version:1,at:old?.at??0,rows:[...rows.values()],...(old?.head?{head:old.head}:{})},now);
   summary.push({source,added,duplicates,local:old?.rows.length??0,incoming:add?.rows.length??0});
  }
  return {blocked:conflict,summary,next};
 }
 // Backups use authenticated encryption, not API/server attestation of their contents.
 const encode=x=>new TextEncoder().encode(x),decode=x=>new TextDecoder("utf-8",{fatal:true}).decode(x);
 const b64=x=>{let s="";for(let i=0;i<x.length;i+=8192)s+=String.fromCharCode(...x.subarray(i,i+8192));return btoa(s);};
 function from64(x,max){if(typeof x!=="string"||x.length>Math.ceil(max/3)*4||!(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/).test(x))throw Error("Invalid encrypted backup encoding.");const s=atob(x);if(s.length>max)throw Error("Backup exceeds size limit.");return Uint8Array.from(s,c=>c.charCodeAt(0));}
 function cryptoReady(){if(!globalThis.crypto?.subtle||!globalThis.crypto.getRandomValues)throw Error("Secure browser Web Crypto required.");return globalThis.crypto;}
 async function derive(secret,salt){if(typeof secret!=="string"||secret.length<12||secret.length>1024)throw Error("Use an independent recovery passphrase of at least 12 characters.");const c=cryptoReady(),base=await c.subtle.importKey("raw",encode(secret),"PBKDF2",false,["deriveKey"]);return c.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations},base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);}
 const aad=e=>encode(JSON.stringify([e.format,e.version,e.owner,e.faction,e.createdAt,e.kdf,e.iterations,e.salt,e.iv]));
 async function encrypt(s,a,secret){
  const data=encode(JSON.stringify(validate(s,a)));if(data.length>maxPlain)throw Error("Backup exceeds size limit.");
  if(!a.local.length&&!Object.values(a.news).some(x=>x.rows.length))throw Error("No financial records to back up.");
  const c=cryptoReady(),salt=c.getRandomValues(new Uint8Array(16)),iv=c.getRandomValues(new Uint8Array(12)),e={format,version:1,owner:s.owner,faction:s.faction,createdAt:a.createdAt,kdf:"PBKDF2-SHA256",iterations,salt:b64(salt),iv:b64(iv)};
  const k=await derive(secret,salt),ciphertext=await c.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(e),tagLength:128},k,data);
  const result=JSON.stringify({...e,ciphertext:b64(new Uint8Array(ciphertext))});if(result.length>maxFile)throw Error("Backup exceeds size limit.");return result;
 }
 async function decrypt(s,text,secret){
  scope(s);if(typeof text!=="string"||text.length>maxFile)throw Error("Backup exceeds size limit.");let e;try{e=JSON.parse(text);}catch{throw Error("Invalid encrypted backup file.");}
  if(!exact(e,["format","version","owner","faction","createdAt","kdf","iterations","salt","iv","ciphertext"])||e.format!==format||e.version!==1||e.owner!==s.owner||e.faction!==s.faction||!time(e.createdAt)||e.kdf!=="PBKDF2-SHA256"||e.iterations!==iterations)throw Error("Unsupported backup or different owner/faction.");
  const salt=from64(e.salt,16),iv=from64(e.iv,12),ciphertext=from64(e.ciphertext,maxPlain+16);if(salt.length!==16||iv.length!==12||ciphertext.length<16)throw Error("Invalid encryption parameters.");
  const k=await derive(secret,salt);let a;try{a=JSON.parse(decode(await cryptoReady().subtle.decrypt({name:"AES-GCM",iv,additionalData:aad(e),tagLength:128},k,ciphertext)));}catch{throw Error("Incorrect passphrase or damaged backup.");}
  if(a?.createdAt!==e.createdAt)throw Error("Backup metadata mismatch.");return validate(s,a);
 }
 return {key,localRecords,newsRecord,archive,validate,localPlan,signature,restoreLocal,newsPlan,encrypt,decrypt,maxFile};
})();
if(typeof module!=="undefined")module.exports=tornFactionFinancialBackup;
