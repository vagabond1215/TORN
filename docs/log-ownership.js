"use strict";
/* Staged account-scoped personal Log worker ownership. Not in production.
 * Separate from the short shared idle transport lock. No timer, storage,
 * network, queued takeover or implicit collection consent.
 */
const tornLogOwnership=(()=>{
  function create({api,locks,visible=()=>true,onRevoke=()=>{}}){
    let active=null;
    const idle=status=>Promise.resolve({status});
    const valid=l=>{
      try{return !!l&&/^[1-9]\d*$/.test(String(l.playerId))&&
        Number.isSafeInteger(Number(l.playerId))&&l.isCurrent()===true&&
        l.isVerified()===true&&visible()===true;}catch{return false;}
    };
    const current=o=>active===o&&o.held&&!o.revoked&&valid(o.lease);
    function revoke(o){
      if(!o||o.revoked)return;
      o.revoked=true; // Fence before awaiting any operation.
      try{if(o.held)onRevoke();}catch{/* guard remains revoked */}finally{o.releaseSignal();}
    }
    function lifecycle(){
      if(active&&!valid(active.lease))revoke(active);
    }
    function acquire(approved){
      lifecycle();
      if(approved!==true)return idle("not-authorized");
      if(active)return idle(current(active)?"owned":"busy");
      if(typeof locks?.request!=="function")return idle("coordination-unavailable");
      let lease;
      try{lease=api.idleLogSession();}catch{return idle("verification-required");}
      if(!valid(lease))return idle("verification-required");
      let ready,finish,releaseSignal,outcome="cancelled";
      const result=new Promise(r=>ready=r);
      const done=new Promise(r=>finish=r);
      const signal=new Promise(r=>releaseSignal=r);
      const o={lease,held:false,revoked:false,work:null,done,releaseSignal};
      active=o;
      // The callback lifetime, not just its initial invocation, holds the lock.
      // Do not steal locks or wait in a queue for another document.
      const hold=async lock=>{
        if(!lock){outcome="occupied";return;}
        if(!valid(lease)||o.revoked||active!==o)return;
        o.held=true;
        ready({status:"acquired"});
        await signal;
        // No successor may run while the old operation is still settling.
        if(o.work)await o.work;
        o.held=false;
      };
      const settled=()=>{
        o.held=false;revoke(o);
        if(active===o)active=null;
        finish({status:"released"});
      };
      try{
        Promise.resolve(locks.request("torn-guide-log-worker:"+String(lease.playerId),
          {mode:"exclusive",ifAvailable:true},hold)).then(
          ()=>{settled();ready({status:outcome});},
          ()=>{settled();ready({status:"coordination-unavailable"});}
        );
      }catch{settled();ready({status:"coordination-unavailable"});}
      return result;
    }
    function run(fn){
      lifecycle();
      const o=active;
      if(!o||!current(o))return idle("not-owned");
      if(o.work)return idle("busy");
      // Schedule the operation only after registering its drain promise.
      // Every asynchronous publication must check this per-operation guard.
      const guard=()=>current(o)&&o.work===work;
      const work=Promise.resolve().then(()=>{
        if(!guard())return {status:"cancelled"};
        return fn(Object.freeze({playerId:String(o.lease.playerId),isCurrent:guard}));
      }).then(value=>guard()?value:{status:"cancelled"},
        ()=>({status:guard()?"worker-error":"cancelled"}));
      o.work=work;
      return work.finally(()=>{if(o.work===work)o.work=null;});
    }
    function release(){
      const o=active;
      if(!o)return idle("released");
      revoke(o);
      return o.done;
    }
    function status(){
      lifecycle();
      return !active?"idle":current(active)?"owned":active.revoked?"draining":"acquiring";
    }
    return Object.freeze({acquire,run,release,lifecycle,status});
  }
  return Object.freeze({create});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=tornLogOwnership;
