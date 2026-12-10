"use strict";
// Scoped private browser archive; not an authorization source or shared server.
const tornFactionDataCache=(()=>{
 const DB="torn-guide-faction-data-v1",STORE="records";
 let opening=null;
 const valid=x=>Number.isSafeInteger(x)&&x>0;
 function key(s,kind,...parts){if(!valid(s?.owner)||!valid(s?.faction))throw Error("Verified cache scope required.");return JSON.stringify([s.owner,s.faction,kind,...parts]);}
 function warKey(s,j){return j.kind==="history"?key(s,"history"):j.kind==="report"?key(s,"report",j.warId):key(s,"window",j.kind,j.from,j.to);}
 function open(){
  if(!opening)opening=new Promise((resolve,reject)=>{
   if(typeof indexedDB==="undefined"){reject(Error("Browser archive unavailable."));return;}
   const r=indexedDB.open(DB,1);
   r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE);};
   r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();opening=null;};resolve(r.result);};
   r.onerror=()=>reject(r.error??Error("Archive open failed."));r.onblocked=()=>reject(Error("Archive upgrade blocked."));
  }).catch(e=>{opening=null;throw e;});
  return opening;
 }
 async function read(k){
  const db=await open();return new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,"readonly"),r=tx.objectStore(STORE).get(k);
   r.onsuccess=()=>resolve(r.result??null);r.onerror=()=>reject(r.error);
   tx.onabort=()=>reject(tx.error??Error("Archive read aborted."));
  });
 }
 // Read only the authenticated caller's report namespace, including legacy v1 records.
 async function reportRecords(s){
  const db=await open(),prefix=key(s,"report").slice(0,-1)+",";
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,"readonly"),out=[];
   const req=tx.objectStore(STORE).openCursor(IDBKeyRange.bound(prefix,prefix+"\uffff"));
   req.onsuccess=()=>{const cursor=req.result;if(!cursor){resolve(out);return;}try{const parts=JSON.parse(cursor.key);if(parts.length===4&&valid(parts[3])&&cursor.value?.version===1)out.push({id:parts[3],record:cursor.value});}catch{}cursor.continue();};
   req.onerror=()=>reject(req.error);tx.onabort=()=>reject(tx.error??Error("Report archive read aborted."));
  });
 }
 async function update(k,merge){
  const db=await open();return new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),r=store.get(k);let out;
   r.onsuccess=()=>{try{out=merge(r.result??null);store.put(out,k);}catch(e){reject(e);tx.abort();}};
   tx.oncomplete=()=>resolve(out);
   tx.onerror=tx.onabort=()=>reject(tx.error??Error("Archive write failed."));
  });
 }
 const pick=(x,fields)=>Object.fromEntries(fields.filter(k=>Object.hasOwn(x??{},k)).map(k=>[k,x[k]]));
 const side=x=>x==null?x:{...pick(x,["id","name"]),faction:x.faction==null?x.faction:pick(x.faction,["id"])};
 function project(j,p){
  if(j.kind==="history")return {rankedwars:p.rankedwars.map(w=>({...pick(w,["id","war_id","start","end","winner"]),factions:w.factions.map(x=>pick(x,["id","name"]))}))};
  if(j.kind==="report"){const r=p.rankedwarreport;return {rankedwarreport:{...pick(r,["id","war_id","start","end"]),factions:r.factions.map(x=>({...pick(x,["id","name"]),members:Array.isArray(x.members)?x.members.map(m=>pick(m,["id","name","attacks","score"])):undefined,rewards:Array.isArray(x.rewards?.items)?{items:x.rewards.items.map(i=>pick(i,["id","name","quantity"]))}:undefined}))}};}
  const prop=j.kind==="attacks"?"attacks":j.kind==="chains"?"chains":"news",rows=p[prop],next=p._metadata.links.next;
  // Persist split decisions without retaining response pagination URLs.
  if(rows.length===100||next)return {[prop]:[],_metadata:{links:{next:"split"}}};
  return {[prop]:rows.map(x=>j.kind==="attacks"?{...pick(x,["id","started","ended","is_ranked_war","result","respect_gain","chain","is_interrupted"]),attacker:side(x.attacker),defender:side(x.defender)}:j.kind==="chains"?pick(x,["id","start","end","chain"]):pick(x,["id","timestamp","text"])),_metadata:{links:{next:null}}};
 }
 function reusable(r,j,at=Date.now()){
  if(r?.version!==1||!Number.isSafeInteger(r.at)||r.at>at||!r.payload)return false;
  if(j.kind==="history")return at-r.at<300000;
  if(j.kind==="report")return true;
  return j.to*1000<=r.at-300000||at-r.at<300000;
 }
 async function getWar(s,j,at=Date.now()){const r=await read(warKey(s,j));return reusable(r,j,at)?r.payload:null;}
 // Retain completed history independently of the latest 20-entry page.
 function historyIndex(old,payload){
  const rows=new Map();
  for(const x of [...(old?.index??old?.payload?.rankedwars??[]),...payload.rankedwars]){
   const id=x.id??x.war_id;if(valid(id)&&Number.isSafeInteger(x.end)&&x.end>0)rows.set(id,x);
  }
  return [...rows.values()];
 }
 async function putWar(s,j,p,at=Date.now()){
  const payload=project(j,p);
  return update(warKey(s,j),old=>old?.at>at?old:{version:1,at,payload,...(j.kind==="history"?{index:historyIndex(old,payload)}:{})});
 }
 function recoverHistory(record,reports,faction,M,at=Date.now()){
  const map=new Map();
  for(const x of record?.index??[]){
   try{for(const row of M.history({rankedwars:[x]},faction,at/1000,true))if(row.end!==null)map.set(row.id,row);}catch{}
  }
  try{for(const row of M.history(record?.payload,faction,at/1000,true))map.set(row.id,row);}catch{}
  for(const {id,record:r} of reports){
   if(!reusable(r,{kind:"report"},at))continue;
   try{const w=M.report(r.payload,faction,id);if(!map.has(id)||map.get(id).end===null)map.set(id,{id,start:w.start,end:w.end,opponent:w.opponent,opponentName:w.opponentName,result:"Completed"});}catch{}
  }
  return {rows:[...map.values()],fresh:reusable(record,{kind:"history"},at)};
 }
 async function getHistory(s,M){const r=await read(warKey(s,{kind:"history"}));return recoverHistory(r,await reportRecords(s),s.faction,M);}
 // Walk all cached branches before requesting any missing branch. Never mark
 // a split marker complete; invalid cached pages become missing work.
 async function restorePages(roots,readPage,parse,isCurrent=()=>true){
  const pending=[],done=[],attacks=[],news=[],chains=[];let reads=0;
  const queue=[...roots];
  while(queue.length&&isCurrent()){
   const j=queue.shift(),payload=await readPage(j);
   if(!isCurrent())return null;
   if(!payload){pending.push(j);continue;}
   let page;try{page=parse(j,payload);}catch{pending.push(j);continue;}
   reads++;
   if(page.split.length){queue.unshift(...page.split);continue;}
   done.push(j);
   (j.kind==="attacks"?attacks:j.kind==="armory"?news:chains).push(...page.rows);
  }
  return isCurrent()?{pending,done,attacks,news,chains,reads}:null;
 }
 function mergeNews(old,incoming,at,head=null){
  const map=new Map((old?.rows??[]).map(x=>[JSON.stringify([x.id,x.at,x.text]),x]));
  for(const x of incoming){const row=pick(x,["id","at","text","source"]);map.set(JSON.stringify([row.id,row.at,row.text]),row);}
  const validHead=x=>Number.isSafeInteger(x?.from)&&x.from>=0&&Number.isSafeInteger(x?.through)&&x.through>x.from&&x.through<=at;
  const prior=old?.head,selected=validHead(head)&&(!validHead(prior)||head.through>prior.through)?head:validHead(prior)?prior:null;
  return {version:1,at:Math.max(old?.at??0,at),rows:[...map.values()].sort((a,b)=>b.at-a.at),...(selected?{head:{from:selected.from,through:selected.through}}:{})};
 }
 // Only the three financial news archives, read in one transaction.
 const financialSources=["depositFunds","giveFunds","crime"];
 async function financialNews(s){
  const db=await open();return new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,"readonly"),store=tx.objectStore(STORE),out={};
   for(const source of financialSources){const r=store.get(key(s,"news",source));r.onsuccess=()=>{if(r.result!=null)out[source]=r.result;};}
   tx.oncomplete=()=>resolve(out);tx.onerror=tx.onabort=()=>reject(tx.error??Error("Financial archive read failed."));
  });
 }
 async function restoreFinancialNews(s,incoming,expected,isCurrent,B){
  if(!isCurrent())throw Error("Faction scope changed.");
  const db=await open();if(!isCurrent())throw Error("Faction scope changed.");
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),current={};let left=financialSources.length,count=0,failure=null;
   function abort(e){failure=e;try{tx.abort();}catch{}}
   for(const source of financialSources){const r=store.get(key(s,"news",source));r.onsuccess=()=>{
    if(r.result!=null)current[source]=r.result;
    if(--left)return;
    try{
     if(!isCurrent())throw Error("Faction scope changed.");
     const canonical={};for(const k of financialSources)if(current[k]!=null)canonical[k]=B.newsRecord(k,current[k]);
     if(JSON.stringify(canonical)!==expected)throw Error("Retained history changed; preview again.");
     const plan=B.newsPlan(canonical,incoming);if(plan.blocked)throw Error("Conflicting stable observation IDs; history not restored.");
     for(const [k,v] of Object.entries(plan.next)){store.put(v,key(s,"news",k));}
     count=plan.summary.reduce((n,x)=>n+x.added,0);
    }catch(e){abort(e);}
   };}
   tx.oncomplete=()=>resolve(count);
   tx.onerror=tx.onabort=()=>reject(failure??tx.error??Error("Financial archive restore failed."));
  });
 }
 async function getNews(s,source){const r=await read(key(s,"news",source));return r?.version===1&&Array.isArray(r.rows)?r:null;}
 async function putNews(s,source,rows,at=Date.now(),head=null){return update(key(s,"news",source),old=>mergeNews(old,rows,at,head));}
 // Separate read-only intelligence archive, not the payout history or authorization source.
 async function getIntelHistory(s,M,at=Date.now()){
  const r=await read(key(s,"intel-history"));
  return r?.version===1&&Array.isArray(r.rows)?r.rows.slice(0,200).map(x=>M.archiveRow(x,s.faction,at)).filter(Boolean):[];
 }
 function mergeIntelHistory(old,rows,faction,M,at=Date.now()){
  const before=old?.version===1&&Array.isArray(old.rows)?old.rows.slice(0,200):[];
  const incoming=rows.map(x=>M.archiveRow(x,faction,at)).filter(x=>x?.at);
  const merged=M.merge([],before.concat(incoming),at,faction).sort((a,b)=>b.end-a.end||b.id-a.id).slice(0,200);
  return {version:1,rows:merged};
 }
 async function putIntelHistory(s,rows,M,at=Date.now()){
  return update(key(s,"intel-history"),old=>mergeIntelHistory(old,rows,s.faction,M,at));
 }
 // Latest observed balance and retained member observations, no expiry. Scope and permissions checked by caller.
 async function getBalance(s,M,at=Date.now()){return M.restoreBalance(await read(key(s,"balance-snapshot")),s,s.rows,at);}
 async function putBalance(s,record,M,at=Date.now()){return update(key(s,"balance-snapshot"),old=>M.chooseBalance(old,record,s,s.rows,at));}
 // Live war observations have their own scope; never contaminate outgoing-only payout windows.
 function liveKey(s,w){
  if(!valid(w?.id)||!valid(w.start)||!valid(w.opponent)||w.opponent===s.faction)throw Error("Invalid live war identity.");
  return key(s,"live-war",w.id,w.start,w.opponent);
 }
 function restoreLiveWar(record,w,at=Date.now()){
  if(record?.version!==1||record.warId!==w.id||record.start!==w.start||record.opponent!==w.opponent||!Number.isSafeInteger(record.at)||record.at>at||!Array.isArray(record.rows)||!Array.isArray(record.done))return null;
  const end=Math.min(Math.floor(at/1000),w.end??Infinity);
  const done=record.done.filter(j=>Number.isSafeInteger(j?.from)&&Number.isSafeInteger(j.to)&&j.from>=w.start&&j.to>=j.from&&j.from<=end&&j.to<=Math.floor(at/1000)).map(j=>({kind:"attacks",from:j.from,to:Math.min(j.to,end)}));
  const rows=record.rows.filter(x=>x?.id!=null&&String(x.id).trim()&&Number.isSafeInteger(x.ended)&&x.ended>=w.start&&x.ended<=end&&x.is_ranked_war===true&&Number.isSafeInteger(x.observedAt)&&x.observedAt<=at);
  return {version:1,warId:w.id,start:w.start,opponent:w.opponent,at:record.at,done,rows};
 }
 function mergeLiveWar(old,w,j,p,at=Date.now()){
  const prior=restoreLiveWar(old,w,Number.isSafeInteger(old?.at)?Math.max(at,old.at):at),rows=new Map((prior?.rows??[]).map(x=>[String(x.id),x]));
  if(!Number.isSafeInteger(j?.from)||!Number.isSafeInteger(j.to)||j.from<w.start||j.to<j.from||j.to>Math.floor(at/1000)||j.to>(w.end??Infinity)||!Array.isArray(p?.rows)||p.split?.length!==0||p.rows.length>=100)throw Error("Unvalidated live war page.");
  const projected=project({kind:"attacks"},{attacks:p.rows,_metadata:{links:{next:null}}}).attacks;
  for(const x of projected){
   if(x.id==null||!String(x.id).trim()||!Number.isSafeInteger(x.ended)||x.ended<j.from||x.ended>j.to)throw Error("Invalid live war attack.");
   if(x.is_ranked_war!==true)continue;
   const k=String(x.id),before=rows.get(k);
   // Later incomplete/redacted records must not erase already observed identities.
   if(before?.observedAt>at)continue;
   const next={...before,...x,observedAt:at};
   for(const field of ["attacker","defender"]){const a=before?.[field],b=x[field];if(a&&(!b||!valid(b.id)))next[field]=a;else if(a&&b&&a.id===b.id&&!valid(b.faction?.id)&&valid(a.faction?.id))next[field]={...b,faction:a.faction};}
   if(typeof before?.respect_gain==="number"&&typeof x.respect_gain!=="number")next.respect_gain=before.respect_gain;
   rows.set(k,next);
  }
  const all=[...(prior?.done??[]),{kind:"attacks",from:j.from,to:j.to}].sort((a,b)=>a.from-b.from||a.to-b.to),done=[];
  for(const x of all){const last=done.at(-1);if(last&&x.from<=last.to+1)last.to=Math.max(last.to,x.to);else done.push({...x});}
  return {version:1,warId:w.id,start:w.start,opponent:w.opponent,at:Math.max(prior?.at??0,at),done,rows:[...rows.values()]};
 }
 function liveMissing(w,done,to){
  let cursor=w.start;const missing=[];
  for(const j of [...done].sort((a,b)=>a.from-b.from)){
   if(j.to<cursor||j.from>to)continue;
   if(j.from>cursor)missing.push({from:cursor,to:Math.min(to,j.from-1)});
   cursor=Math.max(cursor,j.to+1);
  }
  if(cursor<=to)missing.push({from:cursor,to});
  return missing;
 }
 // Small independent fallback for live observations only. Never use as access evidence.
 const liveBackupKey=(s,w)=>"torn-guide:live-war-backup:v1:"+liveKey(s,w);
 function readLiveBackup(s,w){try{return JSON.parse(localStorage.getItem(liveBackupKey(s,w))??"null");}catch{return null;}}
 function writeLiveBackup(s,w,record){try{localStorage.setItem(liveBackupKey(s,w),JSON.stringify(record));return true;}catch{return false;}}
 function combineLiveWar(a,b,w,at=Date.now()){
  const records=[a,b].filter(Boolean).map(r=>restoreLiveWar(r,w,at)).filter(Boolean).sort((x,y)=>x.at-y.at);
  if(!records.length)return null;
  const rows=new Map(),done=[];
  for(const r of records){
   for(const x of r.rows){const k=String(x.id),before=rows.get(k);if(!before||before.observedAt<=x.observedAt)rows.set(k,x);}
   done.push(...r.done);
  }
  done.sort((x,y)=>x.from-y.from||x.to-y.to);const compact=[];
  for(const x of done){const last=compact.at(-1);if(last&&x.from<=last.to+1)last.to=Math.max(last.to,x.to);else compact.push({...x});}
  return {...records.at(-1),rows:[...rows.values()],done:compact};
 }
 async function getLiveWar(s,w,at){
  const k=liveKey(s,w),backup=readLiveBackup(s,w);let primary=null,failed=false;
  try{primary=await read(k);}catch{failed=true;}
  // Evaluate the clock after the async read: a concurrent tab can have saved during it.
  const now=at??Date.now(),record=combineLiveWar(primary,backup,w,now);
  if(!record&&(primary||backup))throw Error("Saved live attack archive could not be validated.");
  if(!record&&failed)throw Error("Browser archive unavailable.");
  if(record&&failed)return {...record,storage:"backup"};
  return record?{...record,storage:primary?"indexeddb":"backup"}:null;
 }
 async function putLiveWar(s,w,j,p,at=Date.now()){
  const k=liveKey(s,w),backup=readLiveBackup(s,w);
  try{
   const record=await update(k,old=>mergeLiveWar(combineLiveWar(old,backup,w,Math.max(at,old?.at??0,backup?.at??0)),w,j,p,at));
   // Redundant checkpoint protects against unsupported/cleared IndexedDB. No pruning if quota is exceeded.
   writeLiveBackup(s,w,record);
   return {...record,storage:"indexeddb"};
  }catch(error){
   const record=mergeLiveWar(backup,w,j,p,at);
   if(!writeLiveBackup(s,w,record))throw error;
   return {...record,storage:"backup"};
  }
 }
 // Separate owner/company namespace; no credentials or raw response payloads.
 function companyKey(owner,company){if(!valid(owner)||!valid(company))throw Error("Invalid company archive scope.");return JSON.stringify([owner,"company",company]);}
 async function getCompany(owner,company){return read(companyKey(owner,company));}
 async function putCompany(owner,company,kind,value,at){return update(companyKey(owner,company),old=>tornJobCompany.snapshot(old,kind,value,at));}
 async function mergeCompany(owner,company,record){return update(companyKey(owner,company),old=>tornJobCompany.combineSnapshots(old,record));}
 async function getWorkHistory(owner){if(!valid(owner))throw Error("Invalid work history owner.");return (await read(JSON.stringify([owner,"workstats-history"])))??[];}
 async function putWorkHistory(owner,p,at){if(!valid(owner))throw Error("Invalid work history owner.");return update(JSON.stringify([owner,"workstats-history"]),old=>tornJobCompany.workHistory(old,p,at));}
 async function mergeWorkHistory(owner,rows){if(!valid(owner))throw Error("Invalid work history owner.");return update(JSON.stringify([owner,"workstats-history"]),old=>tornJobCompany.mergeWorkHistory(old,rows));}
 function personalAttackKey(owner){if(!valid(owner))throw Error("Invalid attack archive owner.");return JSON.stringify([owner,"personal-attacks"]);}
 async function getPersonalAttacks(owner){return tornAttackModel.restore(await read(personalAttackKey(owner)),owner);}
 async function putPersonalAttacks(owner,record){return update(personalAttackKey(owner),old=>tornAttackModel.combine(old,record,owner));}
 function racingKey(owner){if(!valid(owner))throw Error("Invalid racing archive owner.");return JSON.stringify([owner,"personal-racing"]);}
 async function getRacing(owner){return tornRacingModel.restore(await read(racingKey(owner)),owner);}
 async function putRacing(owner,r){return update(racingKey(owner),old=>tornRacingModel.combine(old,r,owner));}
 function moneyHistoryKey(owner){if(!valid(owner))throw Error("Invalid money archive owner.");return JSON.stringify([owner,"personal-money-history"]);}
 async function getMoneyHistory(owner){return tornMoneyModel.merge(await read(moneyHistoryKey(owner)));}
 async function putMoneyHistory(owner,samples){return update(moneyHistoryKey(owner),old=>tornMoneyModel.merge(old,samples));}
 function statHistoryKey(owner){if(!valid(owner))throw Error("Invalid stat history owner.");return JSON.stringify([owner,"personal-base-stat-history"]);}
 async function getStatHistory(owner){return tornStatHistory.merge(await read(statHistoryKey(owner)));}
 async function putStatHistory(owner,rows){return update(statHistoryKey(owner),old=>tornStatHistory.merge(old,rows));}
 return {getStatHistory,putStatHistory,statHistoryKey,getMoneyHistory,putMoneyHistory,moneyHistoryKey,getRacing,putRacing,racingKey,getPersonalAttacks,putPersonalAttacks,personalAttackKey,getCompany,putCompany,mergeCompany,getWorkHistory,putWorkHistory,mergeWorkHistory,companyKey,liveKey,liveBackupKey,combineLiveWar,restoreLiveWar,mergeLiveWar,liveMissing,getLiveWar,putLiveWar,key,warKey,project,reusable,mergeNews,getWar,putWar,getNews,putNews,financialNews,restoreFinancialNews,historyIndex,recoverHistory,getHistory,restorePages,getIntelHistory,putIntelHistory,mergeIntelHistory,getBalance,putBalance};
})();
if(typeof module!=="undefined")module.exports=tornFactionDataCache;
