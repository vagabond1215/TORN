"use strict";
/* Staged composition only. The host supplies the actual legacy Guide and
 * existing API coordinator, wires lifecycle events, and dispatches its
 * existing tick here. Neither acquisition nor selection grants durable consent.
 */
const tornLogOwnedWorker=(()=>{
  function create({api,legacy,openArchive,locks,visible=()=>true,clock=Date.now,onStatus=()=>{}}){
    const durable=tornLogSession.create({api,openArchive,visible,clock,onStatus,managed:true});
    const selector=tornLogWorkerSwitch.create({api,legacy,durable,visible});
    // Fail closed if the legacy host cannot confirm it has fenced direct calls.
    let attached=false;
    const attachment=Promise.resolve(legacy.manageApiWorker()).then(r=>{
      attached=r?.status==="managed";return attached;
    },()=>false);
    const ownership=tornLogOwnership.create({api,locks,visible,onRevoke:()=>{
      selector.stop();durable.stop();
    }});
    let acquiring=false,serial=0;
    async function acquire(approved){
      if(approved!==true)return {status:"not-authorized"};
      if(acquiring)return {status:"busy"};
      acquiring=true;
      const token=serial,lease=api.idleLogSession();
      try{
        if(!lease?.isCurrent()||!lease.isVerified()||visible()!==true)return {status:"verification-required"};
        if(!await attachment||!attached)return {status:"legacy-attachment-error"};
        if(token!==serial||!lease.isCurrent()||!lease.isVerified()||visible()!==true)return {status:"cancelled"};
        return await ownership.acquire(true);
      }finally{acquiring=false;}
    }
    function lifecycle(){
      if(visible()!==true)serial++;
      ownership.lifecycle();selector.lifecycle();
    }
    function dispatch(fn){
      lifecycle();
      return ownership.run(ticket=>fn(ticket.isCurrent));
    }
    function release(){
      serial++;
      return ownership.release();
    }
    return Object.freeze({
      acquire,release,lifecycle,ownershipStatus:ownership.status,mode:selector.mode,active:durable.active,
      tick:now=>dispatch(g=>selector.tick(now,g)),
      selectDurable:approved=>dispatch(g=>selector.selectDurable(approved,g)),
      inspect:()=>dispatch(g=>selector.inspect(g)),
      start:(review,approved)=>dispatch(g=>selector.start(review,approved,g)),
      pause:()=>dispatch(g=>selector.pause(g)),
      inspectPurge:()=>dispatch(g=>selector.inspectPurge(g)),
      purge:(review,approved)=>dispatch(g=>selector.purge(review,approved,g))
    });
  }
  return Object.freeze({create});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=tornLogOwnedWorker;
