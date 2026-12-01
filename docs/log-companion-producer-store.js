"use strict";
/* Isolated producer-side, same-origin IndexedDB prototype. NOT loaded by
 * index.html or the userscript. No GM bridge, transfer marks, deletion,
 * migration, auto-resume, network or release authority.
 */
const tornCompanionProducerStore=((records,staging)=>{
  const VERSION=1,DB_NAME="torn-city-guide:companion-producer-prototype",STORE="producers";
  const exact=(v,ks)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
  const copy=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const check=g=>{if(typeof g!=="function"||g()!==true)throw Error("Producer authorization changed");};
  const approval=v=>{if(v!==true)throw Error("Explicit producer review required");};
  function checked(v,id){
    if(!exact(v,["version","playerId","generation","mode","stage"])||v.version!==VERSION||v.playerId!==id||
       !Number.isSafeInteger(v.generation)||v.generation<1||!["running","paused","limit"].includes(v.mode))throw Error("Invalid producer record");
    staging.validate(v.stage,id);
    // Transfer candidates are NOT trusted producer acknowledgments.
    if(v.stage.entries.some(e=>e.transferred))throw Error("Untrusted producer transfer markers");
    return v;
  }
  function advance(before,id,mode){
    const generation=(before?.generation??0)+1;
    if(!Number.isSafeInteger(generation))throw Error("Producer generation exhausted");
    return checked({version:VERSION,playerId:id,generation,mode,stage:before?copy(before.stage):staging.create(id)},id);
  }
  function open({indexedDB=globalThis.indexedDB,name=DB_NAME}={}){
    if(!indexedDB)return Promise.reject(Error("IndexedDB unavailable"));
    return new Promise((resolve,reject)=>{
      let blocked=false;const req=indexedDB.open(name,VERSION);
      req.onupgradeneeded=e=>{
        if(e.oldVersion!==0){req.transaction.abort();return;}
        req.result.createObjectStore(STORE,{keyPath:"playerId"});
      };
      req.onblocked=()=>{blocked=true;reject(Error("Producer database upgrade blocked"));};
      req.onerror=()=>reject(req.error??Error("Producer database open failed"));
      req.onsuccess=()=>{if(blocked){req.result.close();return;}resolve(connection(req.result));};
    });
  }
  function connection(db){
    let closed=false,lifecycle=0;
    const pending=new Set(),leases=new Map();
    function abortPending(){
      lifecycle++;leases.clear();
      for(const tx of pending)try{tx.abort();}catch{}
    }
    function close(){closed=true;abortPending();db.close();}
    db.onversionchange=close;
    const live=g=>!closed&&typeof g==="function"&&g()===true;
    function run(id,mode,guard,work){
      return new Promise((resolve,reject)=>{
        let tx;
        try{check(()=>live(guard));tx=db.transaction(STORE,mode);}catch(e){reject(e);return;}
        pending.add(tx);let result,failure;
        const abort=e=>{failure=e;try{tx.abort();}catch{}};
        const on=(request,fn)=>{
          request.onsuccess=()=>{try{check(()=>live(guard));fn(request.result);}catch(e){abort(e);}};
        };
        const done=v=>{check(()=>live(guard));result=v;};
        tx.onabort=()=>{pending.delete(tx);reject(failure??tx.error??Error("Producer transaction aborted"));};
        tx.oncomplete=()=>{
          pending.delete(tx);let current=false;
          try{current=live(guard);}catch{}
          // A committed write cannot be undone after completion. Never
          // report rollback or grant a lease when authorization is lost.
          resolve({...result,current});
        };
        try{
          const store=tx.objectStore(STORE);
          on(store.get(id),v=>work(v===undefined?null:checked(v,id),store,on,done));
        }catch(e){abort(e);}
      });
    }
    function reviewValue(value,id){
      return value===null?null:copy(checked(value,id));
    }
    async function review(playerId,guard){
      const id=records.owner(playerId),at=lifecycle;
      const out=await run(id,"readonly",()=>at===lifecycle&&live(guard),(record,store,on,done)=>done({status:record?"ready":"absent",record}));
      if(!out.current||at!==lifecycle||!live(guard))throw Error("Producer authorization changed");
      return out.record;
    }
    function revokeOwner(id){
      for(const [token,lease] of leases)if(lease.id===id)leases.delete(token);
    }
    async function start(playerId,reviewed,approved,guard){
      const id=records.owner(playerId);approval(approved);check(()=>live(guard));
      const before=reviewValue(reviewed,id),at=lifecycle;
      revokeOwner(id);
      const active=()=>at===lifecycle&&live(guard);
      const out=await run(id,"readwrite",active,(current,store,on,done)=>{
        if(!same(current,before)){done({status:"stale"});return;}
        const next=advance(current,id,"running");
        on(store.put(next),()=>done({status:"committed",record:next}));
      });
      if(out.status!=="committed"||!out.current||!active())return {...out,current:false};
      const token=Object.freeze({});
      leases.set(token,{id,generation:out.record.generation,guard,at,busy:false});
      return {...out,lease:token};
    }
    async function pause(playerId,reviewed,approved,guard){
      const id=records.owner(playerId);approval(approved);check(()=>live(guard));
      const before=reviewValue(reviewed,id),at=lifecycle;
      if(!before)throw Error("No reviewed producer record");
      revokeOwner(id);
      return run(id,"readwrite",()=>at===lifecycle&&live(guard),(current,store,on,done)=>{
        if(!same(current,before)){done({status:"stale"});return;}
        const next=advance(current,id,"paused");
        on(store.put(next),()=>done({status:"committed",record:next}));
      });
    }
    async function capture(token,reviewed,packet,now=Date.now()){
      const lease=leases.get(token);
      if(!lease)throw Error("Explicit current producer start required");
      const active=()=>leases.get(token)===lease&&lease.at===lifecycle&&live(lease.guard);
      try{
        if(lease.busy)throw Error("Producer capture already pending");
        lease.busy=true;check(active);
        const before=reviewValue(reviewed,lease.id);
        if(!before||before.generation!==lease.generation||before.mode!=="running")throw Error("Stale producer review");
        const candidate=await staging.capture(before.stage,lease.id,packet,true,active,now);
        check(active);
        const out=await run(lease.id,"readwrite",active,(current,store,on,done)=>{
          if(!same(current,before)){done({status:"stale"});return;}
          if(candidate.status==="unchanged"){done({status:"unchanged",record:current,added:0});return;}
          const next=candidate.status==="limit"?advance(current,lease.id,"limit"):
            checked({...current,stage:candidate.state},lease.id);
          if(!["limit","staged"].includes(candidate.status))throw Error("Invalid staging candidate");
          on(store.put(next),()=>done({status:candidate.status==="limit"?"limit":"committed",record:next,added:candidate.added}));
        });
        if(!out.current||!active()||!["committed","unchanged"].includes(out.status))leases.delete(token);
        return {...out,current:out.current&&live(lease.guard)};
      }catch(e){
        // Includes quota, validation and authorization failure. The
        // ephemeral permission is revoked even when disk cannot record
        // a pause. Persisted "running" is never a restart permission.
        leases.delete(token);throw e;
      }finally{lease.busy=false;}
    }
    return Object.freeze({review,start,pause,capture,abortPending,close});
  }
  return Object.freeze({open,VERSION});
})(
  typeof module!=="undefined"&&module.exports?require("./log-records.js"):tornLogRecords,
  typeof module!=="undefined"&&module.exports?require("./log-companion-staging.js"):tornCompanionLogStaging
);
if(typeof module!=="undefined"&&module.exports)module.exports=tornCompanionProducerStore;
