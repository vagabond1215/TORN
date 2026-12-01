"use strict";
// Pure specification, not a lease store or auth gate. All actor, budget,
// lease and coverage inputs must originate from the authenticated server.
// Claim and completion must run in durable, fenced transactions.
const tornFactionSyncModel=(()=>{
  const MIN=60000;
  const cadence=Object.freeze({membership:5*MIN,armoryAction:5*MIN,armoryDeposit:5*MIN,roster:15*MIN});
  const validId=x=>Number.isSafeInteger(x)&&x>0;
  const stamp=x=>Number.isSafeInteger(x)&&x>=0;
  const opaque=x=>typeof x==="string"&&/^[A-Za-z0-9:_-]{1,120}$/.test(x);
  const currentActor=(actor,faction,now)=>stamp(now)&&validId(faction)&&validId(actor?.member)&&actor.faction===faction&&opaque(actor.session)&&actor.verified===true&&actor.consent===true&&stamp(actor.verifiedAt)&&actor.verifiedAt<=now&&now-actor.verifiedAt<5*MIN&&stamp(actor.expires)&&actor.expires>now&&Array.isArray(actor.sources);
  // Clock timestamps are milliseconds; news bounds are inclusive Torn UTC
  // seconds, exactly matching faction-news-reconciliation. One second
  // is a valid final window. Roster is a snapshot, not a historical log.
  const windowOK=(j,now)=>j.source==="roster"
    ?j.mode==="current"&&j.from==null&&j.to==null
    :Number.isSafeInteger(j.from)&&Number.isSafeInteger(j.to)&&j.from>=1072915200&&j.from<=j.to&&j.to-j.from<86400&&j.to<=Math.floor(now/1000);
  const sameWindow=(a,b)=>a.source===b.source&&a.mode===b.mode&&a.from===b.from&&a.to===b.to;
  function chooseJob({actor,faction,now,jobs,lease,memberBudget,factionBudget}){
    if(!currentActor(actor,faction,now)||actor.idle!==true||!Array.isArray(jobs))return null;
    const budgetOK=(b,cap,spacing)=>b&&stamp(b.lastClaim)&&b.lastClaim<=now&&now-b.lastClaim>=spacing&&Number.isSafeInteger(b.hourCount)&&b.hourCount>=0&&b.hourCount<cap&&stamp(b.backoffUntil)&&b.backoffUntil<=now;
    if(!budgetOK(memberBudget,30,MIN)||!budgetOK(factionBudget,60,MIN))return null;
    // Caller supplies the single current faction lease from durable store.
    if(lease&&(!stamp(lease.expires)||lease.expires>now))return null;
    const candidates=jobs.filter(j=>j&&j.faction===faction&&opaque(j.id)&&Object.hasOwn(cadence,j.source)&&actor.sources.includes(j.source)&&stamp(j.due)&&j.due<=now&&stamp(j.version)&&["backfill","current"].includes(j.mode)&&windowOK(j,now));
    // A duplicate job ID is an invalid queue, not two independent claims.
    if(new Set(candidates.map(j=>j.id)).size!==candidates.length)return null;
    // Keep recent sources fresh, but let old history eventually run even
    // under constant live work. This is a proposed priority, not a guarantee.
    const priority=j=>j.mode==="backfill"&&now-j.due>=30*MIN?0:j.mode==="current"?1:2;
    candidates.sort((a,b)=>priority(a)-priority(b)||a.due-b.due||a.id.localeCompare(b.id));
    const j=candidates[0];
    return j?{id:j.id,faction,member:actor.member,session:actor.session,source:j.source,mode:j.mode,version:j.version,...(j.source!=="roster"?{from:j.from,to:j.to}:{}),expires:Math.min(now+2*MIN,actor.expires,actor.verifiedAt+5*MIN)}:null;
  }
  // A client receipt may never establish completeness by setting a flag.
  // 'verification' represents independently established SERVER evidence,
  // tied to the same lease, source, version and inclusive bounds.
  // Check it inside the same transaction as coverage/effects.
  function mayAdvance({lease,receipt,actor,now,sourceVersion,verification}){
    return !!(lease&&receipt&&verification&&currentActor(actor,lease.faction,now)&&actor.sources.includes(lease.source)&&Object.hasOwn(cadence,lease.source)&&windowOK(lease,now)&&lease.member===actor.member&&lease.session===actor.session&&receipt.faction===lease.faction&&receipt.member===lease.member&&receipt.session===lease.session&&opaque(lease.token)&&receipt.token===lease.token&&receipt.id===lease.id&&sameWindow(receipt,lease)&&stamp(lease.expires)&&now<lease.expires&&stamp(sourceVersion)&&lease.version===sourceVersion&&receipt.version===sourceVersion&&verification.authority==="server-verified"&&verification.faction===lease.faction&&verification.token===lease.token&&verification.id===lease.id&&verification.version===sourceVersion&&sameWindow(verification,lease)&&verification.complete===true&&verification.hasGap===false);
  }
  return {cadence,chooseJob,mayAdvance};
})();
if(typeof module!=="undefined")module.exports=tornFactionSyncModel;
