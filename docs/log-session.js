"use strict";
/* L3 isolated consent/lifecycle controller. No timers or live wiring.
 * A detached exact review must be approved on the same verified lease.
 * Persisted consent is not authority to restart after reload.
 */
const tornLogSession=(()=>{
  function create({api,openArchive,visible,clock=Date.now,onStatus=()=>{},managed=false}){
    const worker=tornLogCollector.create({api,openArchive,visible,clock,onStatus,requireConsent:true,cancelNetwork:!managed});
    let operation=null,review=null,serial=0;
    const lease=()=>api.idleLogSession();
    const verified=l=>!!l&&l.isCurrent()===true&&l.isVerified()===true;
    const current=l=>verified(l)&&visible()===true;
    const allowed=g=>!managed||typeof g==="function"&&g()===true;
    const copy=x=>JSON.parse(JSON.stringify(x));
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    function cancelOperation(){
      serial++;review=null;
      const old=operation;operation=null;old?.store?.abortPending();
    }
    function lifecycle(){
      worker.lifecycle();
      if(operation&&!current(operation.lease)||review&&!current(review.lease))cancelOperation();
    }
    function stop(){cancelOperation();worker.stop();}
    async function withStore(l,fn,owned){
      if(!allowed(owned))return {status:"not-owned"};
      if(operation)return {status:"busy"};
      if(!verified(l))return {status:"verification-required"};
      if(visible()!==true)return {status:"hidden"};
      const token=++serial,op={lease:l,store:null};operation=op;
      const guard=()=>allowed(owned)&&token===serial&&current(l);
      try{
        op.store=await openArchive();
        if(!guard())return {status:"cancelled"};
        const result=await fn(op.store,guard);
        if(!guard())return {status:"cancelled"};
        return result;
      }catch{return {status:guard()?"storage-error":"cancelled"};}
      finally{op.store?.close();if(operation===op)operation=null;}
    }
    async function inspect(kind="start",owned){
      if(!allowed(owned))return {status:"not-owned"};
      lifecycle();
      if(operation)return {status:"busy"};
      review=null;
      const l=lease();
      return withStore(l,async(store,guard)=>{
        const state=kind==="purge"?await store.reviewSources(l.playerId,guard):await store.state(l.playerId,guard);
        if(!guard())return {status:"cancelled"};
        if(kind==="purge"?(state.api?.playerId!==l.playerId||state.companion?.playerId!==l.playerId):state.playerId!==l.playerId)throw Error("Foreign archive review");
        review={kind,lease:l,state:copy(state)};
        return {status:"ready",state:copy(state)};
      },owned);
    }
    function takeReview(kind,expected,l){
      if(!review||review.kind!==kind||!current(review.lease)||review.lease.playerId!==l.playerId||!same(review.state,expected))return null;
      const selected=review.state;review=null;return selected;
    }
    async function start(reviewed,approved,owned){
      if(!allowed(owned))return {status:"not-owned"};
      lifecycle();
      if(approved!==true)return {status:"not-authorized"};
      if(operation||worker.active())return {status:"busy"};
      if(visible()!==true)return {status:"hidden"};
      const l=lease();
      if(!verified(l)){
        // Verification only, never a collection grant.
        return managed?{status:"verification-required"}:worker.start();
      }
      const selected=takeReview("start",reviewed,l);
      if(!selected)return {status:"review-required"};
      return withStore(l,async(store,guard)=>{
        const result=await store.setConsent(l.playerId,selected,true,guard);
        if(!guard())return {status:"cancelled"};
        if(result.status!=="committed")return result;
        return worker.start({generation:result.state.generation,expectedLease:l});
      },owned);
    }
    async function pause(owned){
      if(!allowed(owned))return {status:"not-owned"};
      // Non-destructive pause may cancel a pending approval. It is not
      // tied to a stale review: invalidate the latest generation.
      const l=lease();stop();
      return withStore(l,async(store,guard)=>{
        const state=await store.invalidate(l.playerId,guard);
        return {status:"paused",generation:state.generation};
      },owned);
    }
    async function purge(reviewed,approved,owned){
      if(!allowed(owned))return {status:"not-owned"};
      lifecycle();
      if(approved!==true)return {status:"not-authorized"};
      if(operation)return {status:"busy"};
      const l=lease();
      if(!verified(l))return {status:"verification-required"};
      if(visible()!==true)return {status:"hidden"};
      const selected=takeReview("purge",reviewed,l);
      if(!selected)return {status:"review-required"};
      stop();
      return withStore(l,async(store,guard)=>store.purgeReviewed(l.playerId,selected,true,guard),owned);
    }
    return Object.freeze({inspect:g=>inspect("start",g),inspectPurge:g=>inspect("purge",g),start,pause,purge,stop,lifecycle,tick:g=>allowed(g)?worker.tick(()=>allowed(g)):Promise.resolve({status:"not-owned"}),active:()=>worker.active()});
  }
  return Object.freeze({create});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=tornLogSession;
