"use strict";
/* Staged L4 foundation, never loaded by production. Read-only descriptive
 * observations from an exact reviewed archive, not interpreted gameplay,
 * cash flow, unique event totals, or a guarantee of complete history.
 */
const tornLogHistoryObservations=(()=>{
 const records=typeof module!=="undefined"&&module.exports?require("./log-records.js"):tornLogRecords;
 const preview=typeof module!=="undefined"&&module.exports?require("./log-export-preview.js"):tornLogExportPreview;
 const DAY=86400000,MAX_DAYS=366;
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const copy=x=>JSON.parse(JSON.stringify(x));
 const current=g=>{if(typeof g!=="function"||g()!==true)throw Error("History authorization changed");};
 function day(value){
   if(typeof value!=="string"||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value))throw Error("Use a UTC calendar date");
   const at=Date.parse(value+"T00:00:00.000Z");
   if(!Number.isSafeInteger(at)||at<Date.UTC(2004,0,1)||new Date(at).toISOString().slice(0,10)!==value)throw Error("Invalid UTC calendar date");
   return at;
 }
 function range(from,through){
   const start=day(from),last=day(through),days=(last-start)/DAY+1;
   if(days<1||days>MAX_DAYS)throw Error("Review a range of 1–366 UTC days");
   return {from,through,start,endExclusive:last+DAY,days};
 }
 const blank=()=>({storedRecords:0,oldestObservedAt:null,newestObservedAt:null});
 function observe(target,at){
   target.storedRecords++;
   target.oldestObservedAt=target.oldestObservedAt===null?at:Math.min(target.oldestObservedAt,at);
   target.newestObservedAt=target.newestObservedAt===null?at:Math.max(target.newestObservedAt,at);
 }
 const label=n=>n===0?"no-stored-observations":"stored-observations";
 function coverage(api,period){
   const c=api.checkpoint;
   // An API terminal link is a pagination hint, not a complete interval.
   // The anchor range is not proof of all activity, even when bridged.
   const reasons=[];
   if(c.revision===0)reasons.push("not-collected");
   if(api.blocked!==null)reasons.push("archive-blocked");
   if(c.gap!==null)reasons.push("known-gap");
   if(c.pending!==null)reasons.push("catchup-pending");
   if(c.olderState==="more")reasons.push("older-backfill-pending");
   if(c.olderState==="unknown")reasons.push("older-coverage-unknown");
   if(c.olderState==="terminal")reasons.push("reported-terminal-only");
   if(!c.olderTail||period.start<c.olderTail.at)reasons.push("before-oldest-anchor");
   if(c.headCheckedAt===null||period.endExclusive>c.headCheckedAt)reasons.push("after-last-head-check");
   return {status:"unverified-interval",complete:false,olderState:c.olderState,headCheckedAt:c.headCheckedAt,lastPageAt:c.lastPageAt,
     oldestAnchorAt:c.olderTail?.at??null,newestAnchorAt:c.head?.at??null,blocked:api.blocked,gap:c.gap,catchupPending:c.pending!==null,reasons};
 }
 async function prepare(store,playerId,reviewed,approved,guard,from,through){
   if(approved!==true)throw Error("Explicit reviewed history required");
   current(guard);
   const owner=records.owner(playerId),period=range(from,through),before=copy(reviewed);
   // Reuse exact source counters, per-row validation, cursor checks and
   // combined revision fencing. No independent store or API request.
   const snapshot=await preview.prepareUnified(store,owner,before,true,guard);
   current(guard);
   const days=Array.from({length:period.days},(_,i)=>({date:new Date(period.start+i*DAY).toISOString().slice(0,10),api:blank(),companion:blank(),actualActivityCount:null}));
   const api=blank(),companion=blank(),types=new Map();
   for(const chunk of snapshot.chunks)for(const row of chunk.records){
     current(guard);
     if(row.occurredAt<period.start||row.occurredAt>=period.endExclusive)continue;
     const bucket=days[Math.floor((row.occurredAt-period.start)/DAY)];
     if(row.source==="api-log"){
       observe(api,row.occurredAt);observe(bucket.api,row.occurredAt);
       // Exact metadata grouping only: type ID, category, title. No inferred
       // semantics from fields or titles. Do not aggregate money/energy.
       const key=JSON.stringify([row.typeId,row.category,row.title]);
       if(!types.has(key))types.set(key,{typeId:row.typeId,category:row.category,title:row.title,...blank()});
       observe(types.get(key),row.occurredAt);
     }else if(row.source===records.COMPANION){
       observe(companion,row.occurredAt);observe(bucket.companion,row.occurredAt);
     }else throw Error("Unexpected history source");
   }
   const observed=s=>({...s,observationStatus:label(s.storedRecords),actualActivityCount:null});
   const result={status:"reviewed-observations",playerId:owner,period,review:before,
     api:{...observed(api),coverage:coverage(before.api,period),types:[...types.values()].sort((a,b)=>a.typeId-b.typeId||a.category.localeCompare(b.category)||a.title.localeCompare(b.title))},
     companion:{...observed(companion),coverage:{status:"observed-multiplicity-only",complete:false,revision:before.companion.revision}},
     days:days.map(d=>({...d,api:observed(d.api),companion:observed(d.companion)})),
     uniqueActivityCount:null,financialTotal:null,authority:"descriptive-only",evictionAllowed:false};
   current(guard);
   if(!same(await store.reviewSources(owner,guard),before))throw Error("Archive changed; review history again");
   current(guard);
   return result;
 }
 return Object.freeze({prepare,range,MAX_DAYS});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=tornLogHistoryObservations;
