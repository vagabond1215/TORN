"use strict";
/* Dormant reviewed creation, manual and observed progression.
 * Attestation and matching observations are not proof of game execution.
 * No API, localStorage or gameplay authority. */
const tornTrainingLifecycle=(()=>{
  const section="training-session-review",history="training-cycle-history",spend="training-spend-estimates";
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),copy=x=>JSON.parse(JSON.stringify(x));
  const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
  const value=(b,s)=>b.records.find(r=>r.section===s)?.value;
  const day=t=>Math.floor(t/86400000),fresh=(t,now)=>Number.isSafeInteger(t)&&t>0&&t<=now&&now-t<=300000;
  function context(id,read,guard){
    if(typeof guard!=="function"||guard()!==true)throw Error("Verified account epoch changed");
    const c=read();
    if(!exact(c,["playerId","record","journalPending","decision"])||c.playerId!==id||c.record?.playerId!==id||
       c.record.version!==1||!Number.isSafeInteger(c.record.generation)||c.record.generation<1)throw Error("Invalid training owner or generation");
    if(c.journalPending!==false)throw Error("Recovery journal hold blocks training");
    return copy(c);
  }
  function ledgerRows(b,prior){
    for(const s of [history,spend]){
      if(b.markers.includes(s)||prior.entries.some(e=>e.section===s&&e.digest===null))throw Error("Deleted training history requires review");
    }
    return {historyRows:JSON.parse(value(b,history)??"[]"),receipts:JSON.parse(value(b,spend)??"[]")};
  }
  function availableStart(s,historyRows,receipts){
    // 'started' is the existing cycle identity. Require chronological
    // separation from retained cycles/receipts, not just an unused ID.
    if(historyRows.some(e=>e.ended>=s.started)||receipts.some(e=>e.at>=s.started))throw Error("Training start overlaps retained history or receipt");
  }
  function create(d,historyRows,receipts,now){
    if(!exact(d,["kind","session"])||d.kind!=="create")throw Error("Exact creation decision required");
    const s=d.session;
    if(!tornTrainingRecovery.validSession(s,now)||!fresh(s.started,now)||s.index!==0||s.confirmedSpend!==0||s.notBefore!==0||
       ["recovered","lastConfirmed","drugUntil","boosterUntil","refillDay","statCheckpoint","manualConfirmations","observedConfirmations","observationBaseline","planChanges","checkpointConfirmations","heldRecovery","unresolvedResources"].some(k=>Object.hasOwn(s,k))||
       (s.watch&&(s.watch.sample!==null||Object.hasOwn(s.watch,"issue"))))throw Error("Fresh unstarted training plan required");
    if(s.deadline!=null&&s.deadline<=now)throw Error("Reviewed training deadline expired");
    availableStart(s,historyRows,receipts);
    if(historyRows.length>=30)throw Error("Training archive full");
    // Full exact session bytes plus the confirmed prefix will eventually
    // share the bounded history section. Refuse an obviously unarchivable
    // plan now; later confirmation/retirement still check exact byte limits.
    const minimumArchiveSize=JSON.stringify(historyRows).length+JSON.stringify(JSON.stringify(s)).length;
    if(minimumArchiveSize>=500000)throw Error("Training archive byte capacity requires review");
    if(receipts.length>=2000&&(s.cycleSpend!==0||s.actions.some(a=>a.type!=="train")))throw Error("Training estimate ledger full");
    // An empty manual map is created internally; callers cannot insert
    // a prior confirmation or pre-populate an attested estimate.
    const next={...s,manualConfirmations:{}};
    delete next.watch;
    next.notBefore=Math.ceil(s.started+s.actions[0].at*1000);
    return next;
  }
  function checkRefill(s,at,historyRows,receipts){
    const today=day(at);
    if(tornTrainingRecovery.observedRefillConflict(s,at)||s.refillDay===today||s.actions.slice(0,s.index).some((a,i)=>a.type==="refill"&&
      (s.completed[i]===null?day(tornTrainingRecovery.observationHigh(s.observedConfirmations[i].after)):day(s.completed[i]))===today))throw Error("Refill already confirmed for UTC day");
    if(historyRows.some(e=>{
      const archived=e.retirement?JSON.parse(e.retirement.sessionRaw):null;
      if(archived&&tornTrainingRecovery.archivedRefillConflict(e,at))return true;
      const evidence=archived?.observedConfirmations??{};
      return e.confirmed.some((a,i)=>{
        if(a.type!=="refill")return false;
        const o=evidence?.[i];
        if(o)return day(tornTrainingRecovery.observationHigh(o.after))===today;
        return e.completed[i]===null?day(e.started)<=today&&today<=day(e.ended):day(e.completed[i])===today;
      });
    })||
       receipts.some(e=>e.action==="refill"?day(e.at)===today:!e.action&&day(e.started)<=today&&today<=day(e.at)))
      throw Error("Prior refill attribution requires review");
  }
  function confirm(d,s,historyRows,receipts,now){
    if(!Object.hasOwn(s,"manualConfirmations"))throw Error("Existing session needs separate progression review");
    if(!exact(d,["kind","started","index","action","at","estimatedCost"])||d.kind!=="confirm"||
       d.started!==s.started||d.index!==s.index||s.index>=s.actions.length||!same(d.action,s.actions[s.index]))throw Error("Exact next training action required");
    if(!fresh(d.at,now)||d.at<s.started||d.at<=Math.max(s.lastConfirmed??s.started-1,tornTrainingRecovery.reviewWatermark(s))||d.at<s.notBefore||
       s.observationBaseline&&d.at<=tornTrainingRecovery.observationHigh(s.observationBaseline)||
       (s.deadline!=null&&d.at>=s.deadline))throw Error("Confirmation time conflicts with reviewed training schedule");
    if(d.estimatedCost!==null&&(!Number.isSafeInteger(d.estimatedCost)||d.estimatedCost<0)||
       d.action.type==="train"&&d.estimatedCost!==null&&d.estimatedCost!==0)throw Error("Invalid manual expenditure estimate");
    const total=s.confirmedSpend+(d.estimatedCost??0);
    if(!Number.isSafeInteger(total))throw Error("Confirmed estimate overflow");
    availableStart(s,historyRows,receipts);
    if(total>0&&receipts.length>=2000)throw Error("Training estimate ledger full");
    const step=s.actions[s.index],next=s.actions[s.index+1],timing=s.timing,at=d.at;
    if(["xanax","ecstasy"].includes(step.type)&&at<(s.drugUntil??0))throw Error("Drug cooldown requires review");
    const booster=["candy","dvd"].includes(step.type)?tornTrainingRecovery.reviewedBoosterTiming(s,step.type,
      s.planChanges?.at(-1)?.index===s.index?s.planChanges.at(-1).scheduler:null):null;
    if(booster&&at+(booster.cap*1000)<(s.boosterUntil??0))throw Error("Booster cooldown requires review");
    if(step.type==="refill")checkRefill(s,at,historyRows,receipts);
    const out={...s,index:s.index+1,completed:{...s.completed,[s.index]:at},
      manualConfirmations:{...s.manualConfirmations,[s.index]:{at,estimatedCost:d.estimatedCost,...(s.observationBaseline?{baseline:s.observationBaseline}:{})}},lastConfirmed:at,confirmedSpend:total};
    // Keep the reviewed plan, its action quantities and all prior evidence
    // unchanged. No watcher or stale stat checkpoint is carried forward.
    delete out.watch;delete out.statCheckpoint;delete out.observationBaseline;
    if(step.type==="xanax"||step.type==="ecstasy")out.drugUntil=Math.ceil(at+(step.type==="xanax"?timing.xanaxCD:timing.ecstasyCD)*1000);
    if(step.type==="candy"||step.type==="dvd"){
      const unit=booster.unit;
      // Manual attestation is not observed remaining cooldown. Preserve a
      // conservative upper bound (cap plus one unit, as in legacy candy).
      out.boosterUntil=Math.ceil(Math.max(s.boosterUntil??0,at+(booster.cap+unit)*1000));
    }
    if(step.type==="refill")out.refillDay=day(at);
    out.notBefore=next?Math.ceil(at+Math.max(0,next.at-step.at)*1000):0;
    if(next?.midnightRefill)out.notBefore=Math.max(out.notBefore,(day(at)+1)*86400000);
    return out;
  }
  const low=tornTrainingRecovery.observationLow,high=tornTrainingRecovery.observationHigh;
  function sample(e,s,id,now){
    if(!tornTrainingRecovery.observation(e,id,s.statKey,now)||now-low(e)>120000)throw Error("Fresh coherent owner-bound API observations required");
  }
  function exactStep(d,s,keys,kind){
    if(!Object.hasOwn(s,"manualConfirmations")||!exact(d,keys)||d.kind!==kind||
      d.started!==s.started||d.index!==s.index||s.index>=s.actions.length||!same(d.action,s.actions[s.index]))throw Error("Exact next training action required");
  }
  function baseline(d,s,id,now){
    exactStep(d,s,["kind","started","index","action","sample"],"baseline");
    sample(d.sample,s,id,now);
    if(s.observationBaseline)throw Error("Existing observation baseline requires manual review");
    if(low(d.sample)<=Math.max(s.started-1,s.lastConfirmed??0,tornTrainingRecovery.reviewWatermark(s))||low(d.sample)<s.notBefore||
      s.deadline!=null&&high(d.sample)>=s.deadline)throw Error("Observation baseline conflicts with reviewed schedule");
    // Do not arm an unsupported or clearly ambiguous action.
    const step=s.actions[s.index],timing=s.timing;
    if(step.type==="externalHappy"||step.reason==="Manual Max Candy; quantity unverified"||
       ["xanax","ecstasy","refill"].includes(step.type)&&step.quantity!==1||
       (step.type==="candy"?timing.candyCD:step.type==="dvd"?timing.dvdCD:Infinity)<=120)
      throw Error("Action requires manual review");
    return {...s,observationBaseline:d.sample};
  }
  function observe(d,s,id,historyRows,receipts,now){
    exactStep(d,s,["kind","started","index","action","sample","estimatedCost"],"observe");
    const b=s.observationBaseline,a=d.sample,step=s.actions[s.index],next=s.actions[s.index+1];
    if(!b)throw Error("Persisted observation baseline required");
    sample(a,s,id,now);
    if(!tornTrainingRecovery.observedMatch(step,b,a,s.timing,s.gym.energy))throw Error("Observation does not uniquely support the reviewed action; preserve baseline");
    if(s.deadline!=null&&high(a)>=s.deadline)throw Error("Observation crosses reviewed deadline");
    if(d.estimatedCost!==null&&(!Number.isSafeInteger(d.estimatedCost)||d.estimatedCost<0)||
      step.type==="train"&&d.estimatedCost!==null&&d.estimatedCost!==0)throw Error("Invalid observed expenditure estimate");
    const total=s.confirmedSpend+(d.estimatedCost??0);
    if(!Number.isSafeInteger(total))throw Error("Confirmed estimate overflow");
    availableStart(s,historyRows,receipts);
    if(total>0&&receipts.length>=2000)throw Error("Training estimate ledger full");
    if(step.type==="refill")checkRefill(s,high(a),historyRows,receipts);
    // No exact in-game completion timestamp: the event is only bounded
    // by the two coherent observations. lastConfirmed is a high-water
    // evidence timestamp, not the event timestamp.
    const i=s.index,at=high(a),out={...s,index:i+1,completed:{...s.completed,[i]:null},
      recovered:{...s.recovered,[i]:true},observedConfirmations:{...s.observedConfirmations,[i]:{baseline:b,after:a,estimatedCost:d.estimatedCost}},
      confirmedSpend:total,lastConfirmed:at,drugUntil:Math.ceil(a.sample.cdAt+a.sample.drug*1000),boosterUntil:Math.ceil(a.sample.cdAt+a.sample.booster*1000)};
    delete out.observationBaseline;delete out.watch;delete out.statCheckpoint;
    if(step.type==="refill")out.refillDay=day(at);
    out.notBefore=next?Math.ceil(at+Math.max(0,next.at-step.at)*1000):0;
    if(next?.midnightRefill)out.notBefore=Math.max(out.notBefore,(day(at)+1)*86400000);
    return out;
  }
  // Same-cycle, same-stat/gym/timing suffix replacement only. Do not
  // reconcile an uncertain action by discarding it or asserting completion.
  function replan(d,s,historyRows,receipts,now,scheduler=null){
    if(!Object.hasOwn(s,"manualConfirmations")||!exact(d,["kind","started","index","at","reason","attestedNoAdditionalActions","remaining","deadline","cycleSpend"])||
      d.kind!=="replan"||d.started!==s.started||d.index!==s.index||s.index>=s.actions.length||
      d.attestedNoAdditionalActions!==true||typeof d.reason!=="string"||!d.reason.trim()||d.reason.length>300||
      !Array.isArray(d.remaining)||!d.remaining.length)throw Error("Explicit remaining-plan review and no-additional-action attestation required");
    if(!fresh(d.at,now)||d.at<=Math.max(s.lastConfirmed??s.started-1,tornTrainingRecovery.reviewWatermark(s),s.observationBaseline?high(s.observationBaseline):0))
      throw Error("Replan review time conflicts with retained evidence");
    if((s.planChanges?.length??0)>=12)throw Error("Training plan review history full");
    if(d.deadline!==null&&(!Number.isSafeInteger(d.deadline)||d.deadline<=now)||s.deadline!=null&&(d.deadline===null||d.deadline>s.deadline))
      throw Error("Cannot remove or extend retained deadline without separate policy review");
    if(d.cycleSpend!==null&&(!Number.isFinite(d.cycleSpend)||d.cycleSpend<0||d.cycleSpend>Number.MAX_SAFE_INTEGER))
      throw Error("Invalid reviewed cycle estimate");
    availableStart(s,historyRows,receipts);
    const reserve=s.cycleSpend===null?d.cycleSpend:d.cycleSpend===null?s.cycleSpend:Math.max(s.cycleSpend,d.cycleSpend);
    if(receipts.length>=2000&&Math.max(reserve??0,s.confirmedSpend)>0)throw Error("Training estimate ledger full");
    const notBefore=Math.max(s.notBefore,d.at+1,Math.ceil(s.started+d.remaining[0]?.at*1000));
    const prior={remaining:s.actions.slice(s.index),deadline:s.deadline??null,cycleSpend:s.cycleSpend,
      periods:s.periods,sequence:s.sequence??null,notBefore:s.notBefore};
    const next={remaining:d.remaining,deadline:d.deadline,cycleSpend:reserve,notBefore};
    if(!scheduler&&!s.observationBaseline&&same(prior.remaining,next.remaining)&&prior.deadline===next.deadline&&prior.cycleSpend===next.cycleSpend)
      throw Error("No reviewed remaining-plan change");
    if(next.deadline!==null&&(!Number.isFinite(notBefore)||d.remaining.some(a=>notBefore+(a?.end-d.remaining[0]?.at)*1000>=next.deadline)))
      throw Error("Remaining plan conflicts with reviewed deadline");
    const actions=[...s.actions.slice(0,s.index),...d.remaining];
    const out={...s,actions,deadline:d.deadline,cycleSpend:reserve,notBefore,periods:tornTrainingRecovery.unknownPeriods(),
      drugRisk:actions.some(a=>["xanax","ecstasy"].includes(a?.type)),
      planChanges:[...s.planChanges??[],{index:s.index,at:d.at,reason:d.reason,attestedNoAdditionalActions:true,before:prior,after:next,baseline:s.observationBaseline??null,...(scheduler?{scheduler}:{})}]};
    delete out.sequence;delete out.observationBaseline;delete out.watch;delete out.statCheckpoint;
    // Keep exact prior estimates and cooldowns. No payment/refund or
    // historical action inference; only a reviewed remaining plan.
    if(!tornTrainingRecovery.validSession(out,now))throw Error("Invalid reviewed remaining plan or retained evidence");
    if(JSON.stringify(historyRows).length+JSON.stringify(JSON.stringify(out)).length>=500000)throw Error("Training archive byte capacity requires review");
    return out;
  }
  function scheduleReview(d,s,id,b,prior,historyRows,receipts,now){
    if(!exact(d,["kind","started","index","at","reason","attestedNoAdditionalActions","remaining","cycleSpend","sample","policy",...(Object.hasOwn(d,"resources")?["resources"]:[]),...(Object.hasOwn(d,"advisory")?["advisory"]:[]),...(Object.hasOwn(d,"reconciliation")?["reconciliation"]:[])])||
      d.kind!=="schedule"||s.observationBaseline||!Object.hasOwn(s,"manualConfirmations"))
      throw Error("Exact fresh scheduler review required; resolve existing baseline first");
    for(const section of ["calendar-events","war-settings","manual-war"])
      if(b.markers.includes(section)||prior.entries.some(e=>e.section===section&&e.digest===null))
        throw Error("Deleted scheduler evidence requires review");
    const scheduler={sample:d.sample,policy:d.policy,calendarRaw:value(b,"calendar-events")??null,
      warSettingsRaw:value(b,"war-settings")??null,manualWarRaw:value(b,"manual-war")??null,
      ...(Object.hasOwn(d,"resources")?{resources:d.resources,savedBounds:{drugUntil:s.drugUntil??0,boosterUntil:s.boosterUntil??0}}:{}),
      ...(Object.hasOwn(d,"advisory")?{advisory:d.advisory}:{}),
      ...(Object.hasOwn(d,"reconciliation")?{reconciliation:d.reconciliation}:{})};
    sample(d.sample,s,id,now);
    if(!fresh(d.at,now)||low(d.sample)<=Math.max(s.lastConfirmed??s.started-1,tornTrainingRecovery.reviewWatermark(s)))
      throw Error("Scheduler review time conflicts with retained evidence");
    const limit=tornTrainingRecovery.schedulerLimit(scheduler,s,d.at,id,now);
    const deadline=s.deadline==null?limit:limit===null?s.deadline:Math.min(s.deadline,limit);
    const notBefore=Math.max(s.notBefore,d.at+1,Math.ceil(s.started+d.remaining?.[0]?.at*1000));
    if(now>tornTrainingRecovery.schedulerExpiry(scheduler))throw Error("Fresh scheduler review expired");
    tornTrainingRecovery.schedulerPlan(scheduler,s,d.at,id,now,d.remaining,notBefore,deadline,s.deadline??null);
    if(d.remaining[0].type==="refill")checkRefill(s,d.at,historyRows,receipts);
    const {sample:ignored,policy,resources,advisory,reconciliation,kind,...rest}=d;
    return replan({...rest,kind:"replan",deadline},s,historyRows,receipts,now,scheduler);
  }
  // Review a bounded historical gym-only prefix against the durable
  // earlier baseline. This is not the automatic legacy checkpoint writer.
  function recover(d,s,id,historyRows,receipts,now){
    if(!Object.hasOwn(s,"manualConfirmations")||
      !exact(d,["kind","started","index","through","at","reason","attestedPrefix","attestedNoOtherActions","sample"])||
      d.kind!=="recover"||d.started!==s.started||d.index!==s.index||
      !Number.isSafeInteger(d.through)||d.through<=s.index||d.through>s.actions.length||d.through-s.index>20||
      d.attestedPrefix!==true||d.attestedNoOtherActions!==true||typeof d.reason!=="string"||!d.reason.trim()||d.reason.length>300)
      throw Error("Explicit historical checkpoint and prefix review required");
    const b=s.observationBaseline,a=d.sample;
    if(!b)throw Error("Persisted historical baseline required");
    sample(a,s,id,now);
    if(!fresh(d.at,now)||d.at<high(a)||d.at-low(a)>120000||
      d.at<=Math.max(s.lastConfirmed??s.started-1,tornTrainingRecovery.reviewWatermark(s),high(b)))
      throw Error("Historical checkpoint review time conflicts with evidence");
    if(s.deadline!=null&&high(a)>=s.deadline)throw Error("Historical checkpoint crosses reviewed deadline");
    if((s.checkpointConfirmations?.length??0)>=12)throw Error("Historical checkpoint history full");
    if(tornTrainingRecovery.checkpointMatch(s.actions,s.index,b,a,s.gym.energy)!==d.through)
      throw Error("Historical checkpoint does not uniquely support reviewed gym prefix");
    availableStart(s,historyRows,receipts);
    const completed={...s.completed},recovered={...s.recovered};
    for(let i=s.index;i<d.through;i++){completed[i]=null;recovered[i]=true;}
    const next=s.actions[d.through],last=s.actions[d.through-1],at=d.at;
    const out={...s,index:d.through,completed,recovered,lastConfirmed:at,
      checkpointConfirmations:[...s.checkpointConfirmations??[],{from:s.index,through:d.through,at,reason:d.reason,
        attestedPrefix:true,attestedNoOtherActions:true,baseline:b,after:a,estimatedCost:null,actualQuantities:null}],
      drugUntil:Math.max(s.drugUntil??0,Math.ceil(a.sample.cdAt+a.sample.drug*1000)),
      boosterUntil:Math.max(s.boosterUntil??0,Math.ceil(a.sample.cdAt+a.sample.booster*1000)),
      notBefore:next?Math.max(s.notBefore,Math.ceil(at+Math.max(0,next.at-last.at)*1000),at+1):0};
    if(next?.midnightRefill)out.notBefore=Math.max(out.notBefore,(day(at)+1)*86400000);
    delete out.observationBaseline;delete out.watch;delete out.statCheckpoint;
    if(JSON.stringify(historyRows).length+JSON.stringify(JSON.stringify(out)).length>=500000)throw Error("Training archive byte capacity requires review");
    return out;
  }
  // Release only a held session whose remaining state is unchanged and
  // explicitly reviewed. The active discriminator is dormant storage
  // authority, not production scheduler activation.
  function resume(d,s,id,stageRaw,historyRows,receipts,now){
    if(!exact(d,["kind","started","index","at","reason","attestedNoAdditionalActions","sample"])||d.kind!=="resume"||
      d.started!==s.started||d.index!==s.index||d.attestedNoAdditionalActions!==true||
      typeof d.reason!=="string"||!d.reason.trim()||d.reason.length>300||!fresh(d.at,now))
      throw Error("Explicit held-session review required");
    const stage=tornTrainingRecovery.heldOrigin(stageRaw,id,now);
    sample(d.sample,s,id,now);
    if(!tornTrainingRecovery.heldEvidence(stage,d,id,now))throw Error("Held session conflicts with fresh remaining state or schedule");
    availableStart(s,historyRows,receipts);
    if(historyRows.length>=30)throw Error("Training archive full");
    if(receipts.length>=2000&&(s.cycleSpend!==0||s.confirmedSpend>0||s.actions.slice(s.index).some(a=>a.type!=="train")))
      throw Error("Training estimate ledger full");
    const heldRecovery={stageRaw,at:d.at,reason:d.reason,attestedNoAdditionalActions:true,sample:d.sample};
    const out={...s,manualConfirmations:s.manualConfirmations??{},...tornTrainingRecovery.heldBounds(s,heldRecovery),heldRecovery};
    delete out.watch;
    if(JSON.stringify(historyRows).length+JSON.stringify(JSON.stringify(out)).length>=500000)throw Error("Training archive byte capacity requires review");
    return out;
  }
  // Changed-state restoration is a single held-to-reviewed-storage
  // transition. Do not save an intermediate active or runnable plan.
  function resumeScheduled(d,s,id,stageRaw,b,prior,historyRows,receipts,now){
    if(!exact(d,["kind","started","index","at","reason","attestedNoAdditionalActions","remaining","cycleSpend","sample","policy"])||
      d.kind!=="resumeSchedule"||d.started!==s.started||d.index!==s.index||d.attestedNoAdditionalActions!==true||
      typeof d.reason!=="string"||!d.reason.trim()||d.reason.length>300||!fresh(d.at,now))
      throw Error("Explicit changed-state held review required");
    const stage=tornTrainingRecovery.heldOrigin(stageRaw,id,now);
    if(!tornTrainingRecovery.heldChronology(stage,d,id,now))throw Error("Changed-state held chronology or deadline conflicts with review");
    availableStart(s,historyRows,receipts);
    if(historyRows.length>=30)throw Error("Training archive full");
    const heldRecovery={stageRaw,at:d.at,reason:d.reason,attestedNoAdditionalActions:true,sample:d.sample,mode:"scheduler"};
    const normalized={...s,manualConfirmations:s.manualConfirmations??{}};
    delete normalized.watch;
    const planned=scheduleReview({...d,kind:"schedule"},normalized,id,b,prior,historyRows,receipts,now);
    const out={...planned,...tornTrainingRecovery.heldBounds(s,heldRecovery),heldRecovery};
    if(JSON.stringify(historyRows).length+JSON.stringify(JSON.stringify(out)).length>=500000)throw Error("Training archive byte capacity requires review");
    return out;
  }
  function recoverResource(d,s,id,historyRows,receipts,now){
    exactStep(d,s,["kind","started","index","action","at","reason","attestedExactAction","attestedNoOtherActions","sample","post"],"recoverResource");
    const c=s.planChanges?.at(-1);
    if(!c?.scheduler?.resources||c.index!==s.index||s.observationBaseline)
      throw Error("Persisted exact resource review required");
    sample(d.sample,s,id,now);
    if(!fresh(d.at,now)||d.at-low(d.sample)>120000)throw Error("Fresh historical resource review required");
    const historical={at:d.at,earliest:c.after.notBefore,reason:d.reason,attestedExactAction:d.attestedExactAction,
      attestedNoOtherActions:d.attestedNoOtherActions,post:d.post,actualQuantities:null};
    const v={baseline:c.scheduler.sample,after:d.sample,estimatedCost:null,historical};
    if(!tornTrainingRecovery.historicalResourceMatch(s,c,v,id,now))
      throw Error("Ambiguous historical resource evidence; preserve reviewed plan");
    availableStart(s,historyRows,receipts);
    if(d.action.type==="refill")checkRefill(s,high(d.sample),historyRows,receipts);
    const i=s.index,next=s.actions[i+1],bounds=tornTrainingRecovery.paidBounds(s,d.action.type,d.at,c.scheduler);
    const out={...s,index:i+1,completed:{...s.completed,[i]:null},recovered:{...s.recovered,[i]:true},
      observedConfirmations:{...s.observedConfirmations,[i]:v},lastConfirmed:d.at,
      drugUntil:Math.max(s.drugUntil??0,bounds.drugUntil??0,Math.ceil(d.sample.sample.cdAt+d.sample.sample.drug*1000)),
      boosterUntil:Math.max(s.boosterUntil??0,bounds.boosterUntil??0,Math.ceil(d.sample.sample.cdAt+d.sample.sample.booster*1000)),
      notBefore:next?Math.max(s.notBefore,d.at+1,Math.ceil(d.at+Math.max(0,next.at-d.action.at)*1000)):0};
    if(d.action.type==="refill")out.refillDay=day(high(d.sample));
    if(next?.midnightRefill)out.notBefore=Math.max(out.notBefore,(day(d.at)+1)*86400000);
    delete out.watch;delete out.statCheckpoint;
    if(JSON.stringify(historyRows).length+JSON.stringify(JSON.stringify(out)).length>=500000)throw Error("Training archive byte capacity requires review");
    return out;
  }
  function retainUnresolvedResource(d,s,id,historyRows,receipts,now){
    exactStep(d,s,["kind","started","index","action","at","reason","category","sample","post"],"unresolvedResource");
    const c=s.planChanges?.at(-1);
    if(!c?.scheduler?.resources||c.index!==s.index||s.observationBaseline)
      throw Error("Persisted exact resource review required");
    sample(d.sample,s,id,now);
    if(!fresh(d.at,now)||d.at-low(d.sample)>120000||d.at<=tornTrainingRecovery.reviewWatermark(s))
      throw Error("Fresh unresolved resource review required");
    availableStart(s,historyRows,receipts);
    if(historyRows.length>=30)throw Error("Training archive full");
    const entry={index:s.index,reviewAt:c.at,at:d.at,reason:d.reason,category:d.category,sample:d.sample,post:d.post,
      actualQuantities:null,estimatedCost:null};
    const out={...s,unresolvedResources:[...s.unresolvedResources??[],entry]};
    if(!tornTrainingRecovery.validUnresolvedResources(out,now,id))throw Error("Invalid unresolved resource evidence or review capacity");
    if(JSON.stringify(historyRows).length+JSON.stringify(JSON.stringify(out)).length>=500000)throw Error("Training archive byte capacity requires review");
    return out;
  }
  async function prepare(playerId,reviewed,approved,read,guard,mode,options={}){
    const id=tornAccountStorage.owner(playerId);
    if(approved!==true||typeof read!=="function"||!["create","confirm","baseline","observe","replan","recover","resume","schedule","resumeSchedule","recoverResource","unresolvedResource"].includes(mode))throw Error("Explicit training review required");
    const c=context(id,read,guard);
    if(!same(c,reviewed))throw Error("Training context changed; review again");
    const before=c.record,b=before.bundle;
    if(before.generation===Number.MAX_SAFE_INTEGER)throw Error("Account generation exhausted");
    let prior,s;
    if(mode==="create"){
      if(!exact(before,["version","playerId","generation","bundle"]))throw Error("Active or held training requires separate review");
      prior=await tornAccountTransactionStore.verify(b,id,options);
    }else{
      prior=await tornAccountTransactionStore.verifyTrainingRecord(before,id,options);
      const release=mode==="resume"||mode==="resumeSchedule";
      if(release?before.trainingState.kind!=="held":before.trainingState.kind!=="active")
        throw Error(release?"Exact held training required":"Held training cannot be confirmed");
      s=JSON.parse(value(b,section));
    }
    const {historyRows,receipts}=ledgerRows(b,prior),now=Date.now();
    if(s?.unresolvedResources&&mode!=="unresolvedResource")
      throw Error("Unresolved historical resource evidence blocks progression; reviewed retirement required");
    const bound=s&&tornTrainingRecovery.schedulerBound(s);
    if(bound&&mode!=="schedule"&&mode!=="resumeSchedule"&&mode!=="recoverResource"&&mode!=="unresolvedResource"){
      if(mode!=="confirm")throw Error("Scheduler-bound session requires fresh reviewed gym plan or retirement");
      tornTrainingRecovery.scheduledConfirmation(s,c.decision.at,now);
      tornTrainingRecovery.scheduledPaidConfirmation(s,c.decision.at,now,c.decision.estimatedCost);
    }
    let session=mode==="create"?create(c.decision,historyRows,receipts,now):mode==="confirm"?confirm(c.decision,s,historyRows,receipts,now):
      mode==="baseline"?baseline(c.decision,s,id,now):mode==="observe"?observe(c.decision,s,id,historyRows,receipts,now):mode==="replan"?replan(c.decision,s,historyRows,receipts,now):mode==="recover"?recover(c.decision,s,id,historyRows,receipts,now):
      mode==="resume"?resume(c.decision,s,id,before.trainingState.stageRaw,historyRows,receipts,now):
      mode==="resumeSchedule"?resumeScheduled(c.decision,s,id,before.trainingState.stageRaw,b,prior,historyRows,receipts,now):
      mode==="recoverResource"?recoverResource(c.decision,s,id,historyRows,receipts,now):
      mode==="unresolvedResource"?retainUnresolvedResource(c.decision,s,id,historyRows,receipts,now):
      scheduleReview(c.decision,s,id,b,prior,historyRows,receipts,now);
    if(bound&&mode==="confirm")session={...session,...tornTrainingRecovery.paidBounds(s,c.decision.action.type,c.decision.at,s.planChanges.at(-1).scheduler)};
    if(!tornTrainingRecovery.validSession(session,now,id))throw Error("Invalid resulting training session");
    const records=b.records.filter(r=>r.section!==section);
    records.push({section,value:JSON.stringify(session)});
    records.sort((a,b)=>a.section.localeCompare(b.section));
    // Preserve old deletion markers across legitimate recreation.
    const manifest=await tornAccountRevisions.observe(prior,{records,omitted:[],deleted:b.markers},id,options);
    for(const e of prior.entries)if(e.section!==section&&!same(e,manifest.entries.find(x=>x.section===e.section)))throw Error("Unrelated revision changed");
    const old=prior.entries.find(e=>e.section===section),next=manifest.entries.find(e=>e.section===section);
    if(!next||next.digest===null||next.revision===old?.revision||!same(next.ancestors,old?[old.revision,...old.ancestors].slice(0,32):[]))
      throw Error("Invalid session revision lineage");
    const after={...before,generation:before.generation+1,bundle:{...b,records,manifestRaw:JSON.stringify(manifest)},trainingState:{kind:"active",stageRaw:null}};
    await tornAccountTransactionStore.verifyTrainingRecord(after,id,options);
    const assertCurrent=()=>{
      if(!same(context(id,read,guard),c))throw Error("Training context changed; review again");
      const now=Date.now(),stamp=mode==="create"?c.decision.session.started:c.decision.at;
      if(bound&&mode==="confirm"){
        tornTrainingRecovery.scheduledConfirmation(s,c.decision.at,now);
        tornTrainingRecovery.scheduledPaidConfirmation(s,c.decision.at,now,c.decision.estimatedCost);
      }
      if(mode==="schedule"||mode==="resumeSchedule"){
        const cplan=session.planChanges.at(-1);
        if(now>tornTrainingRecovery.schedulerExpiry(cplan.scheduler)||session.deadline!=null&&session.deadline<=now)
          throw Error("Fresh scheduler review expired");
      }
      if(mode==="recoverResource"||mode==="unresolvedResource"){
        sample(c.decision.sample,session,id,now);
        if(!fresh(stamp,now)||c.decision.post!==null&&now-c.decision.post.at>120000)throw Error("Historical resource review expired");
      }
      if(mode==="baseline"||mode==="observe"||mode==="recover"||mode==="resume"){
        sample(c.decision.sample,session,id,now);
        if(mode==="recover"&&!fresh(stamp,now))throw Error("Historical checkpoint review expired");
        if(mode==="resume"&&(!fresh(stamp,now)||session.deadline!=null&&session.deadline<=now))
          throw Error("Held-session review expired");
      }
      else if(!fresh(stamp,now)||(["create","replan"].includes(mode)&&session.deadline!=null&&session.deadline<=now))throw Error("Training review expired");
    };
    assertCurrent();
    return {before,after,assertCurrent,started:session.started,index:session.index};
  }
  return Object.freeze({prepare});
})();
