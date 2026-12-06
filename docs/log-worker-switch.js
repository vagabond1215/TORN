"use strict";
/* Staged personal Log worker selection. Not loaded by production index.
 * No storage, timer, endpoint or fallback. The host owns its existing tick.
 * Retirement is irreversible for this document; selection is not consent.
 */
const tornLogWorkerSwitch=(()=>{
  function create({api,legacy,durable,visible=()=>true}){
    let mode="legacy",operation=null,serial=0;
    const current=l=>!!l&&l.isCurrent()===true&&l.isVerified()===true&&visible()===true;
    function lifecycle(){
      if(operation&&!current(operation.lease)){serial++;mode="paused";}
      if(mode!=="legacy")durable.lifecycle();
    }
    async function selectDurable(approved,owned=()=>true){
      lifecycle();
      if(approved!==true)return {status:"not-authorized"};
      if(!owned())return {status:"not-owned"};
      if(operation)return {status:"busy"};
      if(mode==="durable")return {status:"selected"};
      const lease=api.idleLogSession();
      if(!current(lease))return {status:"verification-required"};
      const token=++serial,op={lease};operation=op;mode="retiring";
      // Block both tick paths before requesting retirement. Do not call the
      // global idle abort hook: another caller may own the shared transport.
      try{
        const result=await legacy.retireApiWorker();
        if(result?.status!=="retired")throw Error("Legacy retirement not confirmed");
        if(token!==serial||!current(lease)||!owned()){mode="paused";return {status:"cancelled"};}
        mode="durable";
        return {status:"selected"};
      }catch{mode="paused";return {status:token===serial&&current(lease)&&owned()?"retirement-error":"cancelled"};}
      finally{if(operation===op)operation=null;}
    }
    function tick(now,owned){
      lifecycle();
      if(mode==="legacy")return legacy.tick(now,owned);
      if(mode==="durable")return durable.tick(owned);
      return {status:"idle"};
    }
    function stop(){
      // Only stop an already selected/staged durable worker. Legacy remains
      // controlled by its existing UI until a transition is initiated.
      if(mode==="legacy")return;
      serial++;mode="paused";durable.stop();
    }
    const selected=()=>mode==="durable"&&!operation;
    return Object.freeze({
      mode:()=>mode,selectDurable,tick,lifecycle,stop,
      inspect:g=>selected()?durable.inspect(g):Promise.resolve({status:"not-selected"}),
      start:(review,approved,g)=>selected()?durable.start(review,approved,g):Promise.resolve({status:"not-selected"}),
      pause:g=>selected()?durable.pause(g):Promise.resolve({status:"not-selected"}),
      inspectPurge:g=>selected()?durable.inspectPurge(g):Promise.resolve({status:"not-selected"}),
      purge:(review,approved,g)=>selected()?durable.purge(review,approved,g):Promise.resolve({status:"not-selected"})
    });
  }
  return Object.freeze({create});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=tornLogWorkerSwitch;
