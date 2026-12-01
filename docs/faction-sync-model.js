"use strict";
// Pure scheduling specification. NOT a lease store, auth gate or network worker.
// Server must supply trusted, current data and atomically claim the returned job.
const tornFactionSyncModel=(()=>{
  const MIN=60000;
  const cadence={membership:5*MIN,armoryAction:5*MIN,armoryDeposit:5*MIN,roster:15*MIN};
  const validId=x=>Number.isSafeInteger(x)&&x>0;
  const stamp=x=>Number.isSafeInteger(x)&&x>=0;
  function chooseJob({actor,faction,now,jobs,lease,memberBudget,factionBudget}){
    if(!stamp(now)||!validId(faction)||!validId(actor?.member)||actor.faction!==faction||actor.verified!==true||actor.consent!==true||!stamp(actor.verifiedAt)||actor.verifiedAt>now||now-actor.verifiedAt>=5*MIN||actor.idle!==true||!Array.isArray(actor.sources)||!Array.isArray(jobs))return null;
    const budgetOK=(b,cap,spacing)=>b&&stamp(b.lastClaim)&&b.lastClaim<=now&&now-b.lastClaim>=spacing&&Number.isSafeInteger(b.hourCount)&&b.hourCount>=0&&b.hourCount<cap&&stamp(b.backoffUntil)&&b.backoffUntil<=now;
    if(!budgetOK(memberBudget,30,MIN)||!budgetOK(factionBudget,60,MIN))return null;
    if(lease&&(!stamp(lease.expires)||lease.expires>now))return null;
    const candidates=jobs.filter(j=>{
      if(!j||j.faction!==faction||typeof j.id!=="string"||!j.id||!Object.hasOwn(cadence,j.source)||!actor.sources.includes(j.source)||!stamp(j.due)||j.due>now||!stamp(j.version))return false;
      if(j.mode==="backfill")return stamp(j.from)&&stamp(j.to)&&j.from<j.to&&j.to<=now;
      return j.mode==="current";
    }).sort((a,b)=>(a.mode==="backfill")-(b.mode==="backfill")||a.due-b.due||a.id.localeCompare(b.id));
    const j=candidates[0];
    return j?{id:j.id,faction,member:actor.member,source:j.source,mode:j.mode,version:j.version,...(j.mode==="backfill"?{from:j.from,to:j.to}:{}),expires:now+2*MIN}:null;
  }
  // Check whether a completion has authority to advance a cursor. This
  // check must run inside the same durable transaction as coverage/effects.
  function mayAdvance({lease,receipt,actor,now,sourceVersion}){
    return !!(lease&&receipt&&actor&&stamp(now)&&actor.verified===true&&actor.consent===true&&stamp(actor.verifiedAt)&&actor.verifiedAt<=now&&now-actor.verifiedAt<5*MIN&&Array.isArray(actor.sources)&&actor.sources.includes(lease.source)&&lease.faction===actor.faction&&lease.member===actor.member&&receipt.faction===lease.faction&&receipt.member===lease.member&&typeof lease.token==="string"&&lease.token.length>0&&receipt.token===lease.token&&receipt.id===lease.id&&stamp(lease.expires)&&now<lease.expires&&stamp(sourceVersion)&&lease.version===sourceVersion&&receipt.version===sourceVersion&&receipt.verifiedCoverage===true&&receipt.complete===true&&receipt.hasGap===false);
  }
  return {cadence,chooseJob,mayAdvance};
})();
if(typeof module!=="undefined")module.exports=tornFactionSyncModel;
