"use strict";
/* Staged durable viewer. Unloaded by production index until authenticated
 * acceptance. Uses the existing exact combined snapshot reader, never writes
 * an archive, polls Torn, resumes consent or claims unique event coverage. */
const tornDurableLogView=(()=>{
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const size=50;
 function project(r){
  if(r.source==="api-log")return {id:r.sourceId,at:r.occurredAt,source:"api",category:r.category,title:r.title,data:{...r.fields},text:tornLogRecords.text(r)};
  if(r.source==="companion-log")return {id:r.sourceId,at:r.occurredAt,source:"companion",category:null,title:null,data:{},text:r.text};
  throw Error("Unknown archive source");
 }
 function create({api,openArchive=()=>tornLogArchive.open(),visible=()=>true,preview=tornLogExportPreview.prepareUnified,encode=null}){
  let session=null,operation=null,reviewed=null,serial=0;
  const current=l=>!!l&&l.isCurrent()===true&&l.isVerified()===true&&visible()===true;
  function invalidate(){serial++;session=null;reviewed=null;operation?.store?.abortPending();}
  function lifecycle(){if(session&&!current(session.lease)||operation&&!current(operation.lease)||reviewed&&!current(reviewed.lease))invalidate();}
  const copy=x=>JSON.parse(JSON.stringify(x));
  // Inspect only metadata before an explicit approval. The returned review
  // is detached; the internally retained review is bound to this lease.
  async function inspect(purpose="load"){
   if(!["load","export"].includes(purpose))return {status:"review-required"};
   if(purpose==="export"&&typeof encode!=="function")return {status:"export-unavailable"};
   lifecycle();
   if(operation)return {status:"busy"};
   const lease=api.idleLogSession();if(!current(lease))return {status:"verification-required"};
   reviewed=null;
   const token=++serial,op={lease,store:null};operation=op;
   const guard=()=>token===serial&&current(lease);
   try{
    op.store=await openArchive();if(!guard())return {status:"cancelled"};
    const review=await op.store.reviewSources(lease.playerId,guard);
    if(!guard())return {status:"cancelled"};
    if(review?.api?.playerId!==lease.playerId||review?.companion?.playerId!==lease.playerId)throw Error("Foreign archive review");
    reviewed={lease,purpose,review:copy(review)};
    return {status:"ready",review:copy(review)};
   }catch{return {status:guard()?"storage-or-review-error":"cancelled"};}
   finally{op.store?.close();if(operation===op)operation=null;}
  }
  async function refresh(approved,expected){
   lifecycle();
   if(approved!==true)return {status:"review-required"};
   if(operation)return {status:"busy"};
   const lease=api.idleLogSession();if(!current(lease))return {status:"verification-required"};
   const selected=reviewed;
   if(!selected||selected.purpose!=="load"||!current(selected.lease)||selected.lease.playerId!==lease.playerId||!equal(expected,selected.review))return {status:"review-required"};
   reviewed=null;
   const token=++serial,op={lease,store:null};operation=op;
   const guard=()=>token===serial&&current(lease);
   // A failed refresh cannot publish partial rows or expose another owner.
   if(session?.lease.playerId!==lease.playerId)session=null;
   try{
    op.store=await openArchive();if(!guard())return {status:"cancelled"};
    const review=await op.store.reviewSources(lease.playerId,guard);
    if(!guard())return {status:"cancelled"};
    if(!equal(review,selected.review))return {status:"review-changed",retained:!!session&&current(session.lease)};
    const snapshot=await preview(op.store,lease.playerId,selected.review,true,guard);
    if(!guard())return {status:"cancelled"};
    if(snapshot.playerId!==lease.playerId||snapshot.source!=="unified-log"||!equal(snapshot.review,review)||snapshot.evictionAllowed!==false)throw Error("Invalid durable preview");
    const seen=new Set(),counts={api:0,companion:0},rows=[];
    for(const chunk of snapshot.chunks)for(const r of chunk.records){
     if(r.playerId!==lease.playerId)throw Error("Foreign archive row");
     const row=project(r),key=JSON.stringify([row.source,row.id]);
     if(seen.has(key))throw Error("Duplicate archive identity");
     seen.add(key);counts[row.source]++;rows.push(row);
    }
    if(rows.length!==snapshot.count||counts.api!==snapshot.sourceCounts?.api||counts.companion!==snapshot.sourceCounts?.companion)throw Error("Archive count mismatch");
    rows.sort((a,b)=>b.at-a.at||a.source.localeCompare(b.source)||b.id.localeCompare(a.id));
    session={lease,review,rows,loadedAt:Date.now(),counts:{...snapshot.sourceCounts},coverage:snapshot.coverage};
    return {status:"loaded",count:rows.length};
   }catch{return {status:guard()?"storage-or-review-error":"cancelled",retained:!!session&&current(session.lease)};}
   finally{op.store?.close();if(operation===op)operation=null;}
  }
  // One-use export review; existing codec rechecks metadata and encrypts.
  async function exportReviewed(expected,approved,secret,deliver,owned=()=>true){
   lifecycle();
   if(approved!==true)return {status:"review-required"};
   if(operation)return {status:"busy"};
   if(typeof encode!=="function"||typeof deliver!=="function")return {status:"export-unavailable"};
   if(typeof secret!=="string"||secret.length<12||secret.length>1024)return {status:"passphrase-required"};
   const lease=api.idleLogSession(),selected=reviewed;
   if(!current(lease)||owned()!==true)return {status:"verification-required"};
   if(!selected||selected.purpose!=="export"||!current(selected.lease)||selected.lease.playerId!==lease.playerId||!equal(expected,selected.review))return {status:"review-required"};
   reviewed=null;
   const token=++serial,op={lease,store:null};operation=op;
   const guard=()=>token===serial&&current(lease)&&owned()===true;
   try{
    op.store=await openArchive();if(!guard())return {status:"cancelled"};
    if(!equal(await op.store.reviewSources(lease.playerId,guard),selected.review))return {status:"review-changed"};
    if(!guard())return {status:"cancelled"};
    const text=await encode(op.store,lease.playerId,selected.review,true,guard,secret);
    if(!guard())return {status:"cancelled"};
    if(!equal(await op.store.reviewSources(lease.playerId,guard),selected.review))return {status:"review-changed"};
    if(!guard())return {status:"cancelled"};
    if(typeof text!=="string"||!text.length)throw Error("Invalid encrypted export");
    deliver(text);
    return {status:"download-requested",count:selected.review.api.count+selected.review.companion.count,evictionAllowed:false};
   }catch{return {status:guard()?"export-error":"cancelled"};}
   finally{op.store?.close();if(operation===op)operation=null;}
  }
  function view({query="",date="",source="all",page=0}={}){
   lifecycle();const s=session;
   if(!s||!current(s.lease))return {status:"not-loaded",rows:[],total:null};
   const q=String(query).trim().toLowerCase().slice(0,200),validSource=["all","api","companion"].includes(source)?source:"all";
   const matches=s.rows.filter(r=>(validSource==="all"||r.source===validSource)&&(!q||[r.text,r.category,r.title].join(" ").toLowerCase().includes(q))&&(!date||new Date(r.at).toISOString().slice(0,10)===date));
   const pages=Math.max(1,Math.ceil(matches.length/size)),index=Math.min(pages-1,Math.max(0,Number.isSafeInteger(page)?page:0));
   return {status:"snapshot",playerId:s.lease.playerId,loadedAt:s.loadedAt,total:s.rows.length,matching:matches.length,sourceCounts:{...s.counts},page:index,pages,rows:matches.slice(index*size,(index+1)*size).map(x=>({...x,data:{...x.data}})),coverage:s.coverage,blocked:s.review.api.blocked??s.review.api.checkpoint.gap??null,olderState:s.review.api.checkpoint.olderState};
  }
  // Explicit verification of snapshot currency before a consumer may use it.
  // No synchronous snapshot is authoritative for finances or deletion.
  async function checkCurrent(){
   lifecycle();const s=session;if(!s)return {status:"not-loaded"};
   if(operation)return {status:"busy"};
   const token=serial,op={lease:s.lease,store:null};operation=op;
   const guard=()=>session===s&&serial===token&&current(s.lease);
   try{op.store=await openArchive();if(!guard())return {status:"cancelled"};const review=await op.store.reviewSources(s.lease.playerId,guard);if(!guard())return {status:"cancelled"};if(!equal(review,s.review)){invalidate();return {status:"changed"};}return {status:"current"};}
   catch{return {status:guard()?"storage-error":"cancelled"};}
   finally{op.store?.close();if(operation===op)operation=null;}
  }
  return Object.freeze({inspect,refresh,exportReviewed,view,checkCurrent,lifecycle,close:invalidate});
 }
 return Object.freeze({create,project});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=tornDurableLogView;
