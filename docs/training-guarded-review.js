"use strict";
/* Dormant composition of reviewed source leases and the existing schedule
 * transaction. The injected host is not itself proof of authentication. */
const tornTrainingGuardedReview=(()=>{
  const AGE=120000,LEASE=5000;
  const exact=(v,ks)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
  const int=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  const copy=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const freeze=v=>{if(v&&typeof v==="object"){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
  function create({readContext,lease,write,now=Date.now,verifyOptions={}}){
    if(typeof readContext!=="function"||typeof write!=="function"||typeof now!=="function"||
      !lease||typeof lease.isCurrent!=="function"||typeof lease.read!=="function"||typeof lease.readActivity!=="function")
      throw Error("Verified guarded scheduling host required");
    const approvals=new WeakMap();
    function capture(id){
      if(lease.playerId!==id||lease.isCurrent()!==true)throw Error("Verified account epoch changed");
      const c=readContext();
      if(!exact(c,["playerId","record","journalPending","eventWorkspaceRaw"])||c.playerId!==id||c.record?.playerId!==id||c.journalPending!==false||
        !(c.eventWorkspaceRaw===null||typeof c.eventWorkspaceRaw==="string"&&c.eventWorkspaceRaw.length<=250000))
        throw Error("Foreign account or recovery hold");
      const result=copy(c);
      if(lease.isCurrent()!==true)throw Error("Verified account epoch changed");
      return result;
    }
    async function preview(id,reviewed,intent){
      if(typeof id!=="string"||!/^[1-9][0-9]{0,14}$/.test(id)||!intent||typeof intent!=="object")throw Error("Exact owner and training intent required");
      const at=now(),c=capture(id),input=copy(intent);
      if(!int(at,1)||!same(c,reviewed))throw Error("Guarded schedule context changed");
      const rec=c.record,rows=rec.bundle?.records;
      if(rec.trainingState?.kind!=="active"||rec.trainingState.stageRaw!==null||
        !Array.isArray(rows)||!rows.some(x=>x.section==="inventory-reserve-targets")||
        !rows.some(x=>x.section==="activity-commitment-review"))throw Error("Active durable reservation and commitment authority required");
      const s=JSON.parse(rows.find(x=>x.section==="training-session-review").value);
      const pins=new Map();
      let expiresAt=Math.min(at+LEASE,(Math.floor(at/86400000)+1)*86400000-1);
      const assertBase=()=>{
        if(!int(now(),at,expiresAt)||!same(capture(id),c))throw Error("Guarded schedule context changed or expired");
        return true;
      };
      function fetchPin(kind,qualifier=null,activity=false){
        assertBase();
        const key=JSON.stringify([activity,kind,qualifier]);
        const v=activity?lease.readActivity(kind):lease.read(kind,qualifier);
        if(!exact(v,["playerId","at","origin","cached","error","failure","coverage","data"])||v.playerId!==id||
          v.origin!=="API"||v.cached!==false||v.error!==false||v.failure!==false||v.coverage!=="complete"||
          !int(v.at,1,now())||now()-v.at>AGE)throw Error("Fresh complete guarded source required: "+kind);
        if(pins.has(key)&&!same(pins.get(key),v))throw Error("Guarded source receipt changed: "+kind);
        if(!pins.has(key))pins.set(key,copy(v));
        expiresAt=Math.min(expiresAt,v.at+AGE);
        return copy(v);
      }
      const pinned={playerId:id,isCurrent:assertBase,read:(k,q=null)=>fetchPin(k,q),readActivity:k=>fetchPin(k,null,true)};
      const coverage=await tornTrainingActivityCoverage.create({readContext:()=>capture(id),lease:pinned,now,verifyOptions}).prepare(id,c);
      expiresAt=Math.min(expiresAt,coverage.expiresAt);
      const sources={};
      for(const k of ["bars","cooldowns","battleStats","refill","profile","travel","races","gym","education","icons","itemCatalog"])
        sources[k]=fetchPin(k,k==="battleStats"?s.statKey:null);
      const war=fetchPin("war",null,true),ranked=fetchPin("factionWars");
      if(!exact(war.data,["factionId","ranked"])||!int(war.data.factionId,1)||!exact(ranked.data,["ranked"])||!same(war.data.ranked,ranked.data.ranked))
        throw Error("Scoped ranked war evidence conflicts");
      // Scope is verified across the three war observations; use the
      // oldest timestamp, not the newer unscoped scheduler timestamp.
      sources.factionWars={...ranked,at:Math.min(war.at,ranked.at)};
      const head=input.remaining?.[0]?.type;
      if(head==="refill")sources.money=fetchPin("money");
      else if(["candy","dvd","xanax","ecstasy"].includes(head)){
        sources.inventory=fetchPin("inventory",head==="candy"?"Candy":head==="dvd"?"Booster":"Drug");
        sources.perks=fetchPin("perks",input.itemId);
      }
      const assertPins=()=>{
        assertBase();
        for(const [key] of pins){const [activity,k,q]=JSON.parse(key);fetchPin(k,q,activity);}
        assertBase();return true;
      };
      const coverageGuard=()=>{assertPins();coverage.assertCurrent();return true;};
      const reservationContext=freeze({playerId:id,record:copy(rec),journalPending:false,sources:copy(sources),workspace:null,coverage:coverage.coverage});
      const reservations=tornTrainingReservations.create({read:()=>reservationContext,guard:coverageGuard,now}).prepare(id,reservationContext);
      expiresAt=Math.min(expiresAt,reservations.expiresAt);
      const evidence=tornTrainingEvidence.create({read:()=>reservations.context,guard:reservations.assertCurrent,now}).prepare(id,reservations.context,input,true);
      expiresAt=Math.min(expiresAt,evidence.expiresAt);
      const guard=()=>{assertPins();coverage.assertCurrent();reservations.assertCurrent();evidence.assertCurrent();assertBase();return true;};
      guard();
      const displayed=freeze({playerId:id,generation:rec.generation,started:s.started,index:s.index,
        decision:copy(evidence.context.decision),reservations:copy(reservations.context.reservations),
        activityReport:copy(coverage.report),expiresAt});
      approvals.set(displayed,{id,context:evidence.context,guard});
      return displayed;
    }
    async function commit(review,approved){
      if(approved!==true||!review||typeof review!=="object"||!approvals.has(review))throw Error("Explicit exact guarded review approval required");
      const c=approvals.get(review);
      approvals.delete(review); // no reuse, including after abort or stale
      c.guard();
      return write(c.id,c.context,true,()=>{c.guard();return c.context;},c.guard);
    }
    return Object.freeze({preview,commit});
  }
  function forProduction(){throw Error("Guarded training scheduling host not installed");}
  return Object.freeze({create,forProduction});
})();
if(typeof module!=="undefined")module.exports=tornTrainingGuardedReview;
